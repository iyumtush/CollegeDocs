package com.collegedocs.admin;

import com.collegedocs.auth.UserEntity;
import com.collegedocs.common.Constants;
import com.collegedocs.request.RequestEntity;
import com.collegedocs.request.RequestRepository;
import com.lowagie.text.Document;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import org.apache.poi.ss.usermodel.BorderStyle;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.HorizontalAlignment;
import org.apache.poi.ss.usermodel.IndexedColors;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFColor;
import org.apache.poi.xssf.usermodel.XSSFFont;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class AdminReportService {
    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final DateTimeFormatter DATE_FMT =
            DateTimeFormatter.ofPattern("dd MMM yyyy").withZone(IST);
    private static final DateTimeFormatter TIME_FMT =
            DateTimeFormatter.ofPattern("hh:mm a").withZone(IST);
    private static final DateTimeFormatter FILE_DATE_FMT =
            DateTimeFormatter.ofPattern("yyyy-MM-dd").withZone(IST);
    private static final DateTimeFormatter GENERATED_FMT =
            DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a 'IST'").withZone(IST);

    private final RequestRepository requestRepository;

    public AdminReportService(RequestRepository requestRepository) {
        this.requestRepository = requestRepository;
    }

    @Transactional(readOnly = true)
    public RecordsReportDto buildReport(String branchFilter, String statusFilter, String typeFilter) {
        List<RequestEntity> all = requestRepository.findAllByOrderByCreatedAtDesc();

        Set<String> availableBranches = new TreeSet<>();
        Set<String> availableTypes = new TreeSet<>();
        for (RequestEntity r : all) {
            availableBranches.add(resolveBranch(r));
            availableTypes.add(resolveType(r));
        }

        List<RequestEntity> filtered = all.stream()
                .filter(r -> matchesFilter(resolveBranch(r), branchFilter))
                .filter(r -> matchesFilter(r.getStatus(), statusFilter))
                .filter(r -> matchesFilter(resolveType(r), typeFilter))
                .toList();

        long approvedCount = 0;
        long rejectedCount = 0;
        long pendingCount = 0;
        long withHodCount = 0;

        Map<String, BranchAccumulator> branchMap = new TreeMap<>();
        Map<String, Long> typeCounts = new TreeMap<>();
        List<RecordRowDto> rows = new ArrayList<>(filtered.size());

        for (RequestEntity r : filtered) {
            String branch = resolveBranch(r);
            String type = resolveType(r);
            String status = r.getStatus() != null ? r.getStatus() : Constants.Status.PENDING;

            BranchAccumulator acc = branchMap.computeIfAbsent(branch, BranchAccumulator::new);
            acc.total++;
            acc.byType.merge(type, 1L, Long::sum);
            typeCounts.merge(type, 1L, Long::sum);

            switch (status) {
                case Constants.Status.HOD_APPROVED -> {
                    approvedCount++;
                    acc.approved++;
                }
                case Constants.Status.REJECTED -> {
                    rejectedCount++;
                    acc.rejected++;
                }
                case Constants.Status.CLASS_INCHARGE_APPROVED -> {
                    withHodCount++;
                    acc.withHod++;
                }
                default -> {
                    pendingCount++;
                    acc.pending++;
                }
            }

            UserEntity student = r.getStudent();
            Instant created = r.getCreatedAt() != null ? r.getCreatedAt() : Instant.now();
            String refId = r.getCertificateId() != null && !r.getCertificateId().isBlank()
                    ? r.getCertificateId()
                    : "REQ-" + r.getId().substring(0, Math.min(8, r.getId().length())).toUpperCase();

            rows.add(new RecordRowDto(
                    r.getId(),
                    refId,
                    DATE_FMT.format(created),
                    TIME_FMT.format(created),
                    student != null && student.getName() != null ? student.getName() : "-",
                    student != null && student.getEmail() != null ? student.getEmail() : "-",
                    student != null && student.getCollegeId() != null ? student.getCollegeId() : "-",
                    student != null && student.getRollNumber() != null ? student.getRollNumber() : "-",
                    branch,
                    r.getSection() != null ? r.getSection() : (student != null && student.getSection() != null ? student.getSection() : "-"),
                    r.getCourse() != null ? r.getCourse() : "-",
                    r.getYearOfStudy() != null ? r.getYearOfStudy() : "-",
                    r.getSemester() != null ? r.getSemester() : "-",
                    r.getAcademicSession() != null ? r.getAcademicSession() : "-",
                    type,
                    r.getAttendancePercentage(),
                    status,
                    r.getReason() != null ? r.getReason() : "-",
                    r.getClassInchargeComment() != null ? r.getClassInchargeComment() : "",
                    r.getHodComment() != null ? r.getHodComment() : ""
            ));
        }

        List<BranchSummaryDto> branchSummaries = branchMap.values().stream()
                .map(a -> new BranchSummaryDto(a.branch, a.total, a.approved, a.rejected, a.pending, a.withHod, a.byType))
                .toList();

        SummaryDto summary = new SummaryDto(
                filtered.size(),
                approvedCount,
                rejectedCount,
                pendingCount,
                withHodCount
        );

        return new RecordsReportDto(
                GENERATED_FMT.format(Instant.now()),
                summary,
                branchSummaries,
                typeCounts,
                new ArrayList<>(availableBranches),
                new ArrayList<>(availableTypes),
                rows
        );
    }

    public ExportedFile exportPdf(String branchFilter, String statusFilter, String typeFilter) {
        RecordsReportDto report = buildReport(branchFilter, statusFilter, typeFilter);
        String filename = "collegedocs-records-" + FILE_DATE_FMT.format(Instant.now()) + ".pdf";

        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4.rotate(), 24, 24, 28, 28);
            PdfWriter.getInstance(doc, out);
            doc.open();

            Color bluePrimary = new Color(37, 99, 235);
            Color lightBlue = new Color(239, 246, 255);
            Color borderGray = new Color(226, 232, 240);
            Color altRow = new Color(248, 250, 252);
            Color greenText = new Color(22, 163, 74);
            Color redText = new Color(220, 38, 38);

            Font titleFont = new Font(Font.HELVETICA, 16, Font.BOLD, bluePrimary);
            Font subtitleFont = new Font(Font.HELVETICA, 9, Font.NORMAL, Color.DARK_GRAY);
            Font sectionFont = new Font(Font.HELVETICA, 11, Font.BOLD, Color.BLACK);
            Font headerFont = new Font(Font.HELVETICA, 8, Font.BOLD, Color.WHITE);
            Font cellFont = new Font(Font.HELVETICA, 7.5f, Font.NORMAL, Color.BLACK);
            Font cellBold = new Font(Font.HELVETICA, 7.5f, Font.BOLD, Color.BLACK);

            Paragraph title = new Paragraph("CollegeDocs - Overall Certificate Records Report", titleFont);
            title.setSpacingAfter(2);
            doc.add(title);

            String filterLabel = buildFilterLabel(branchFilter, statusFilter, typeFilter);
            Paragraph meta = new Paragraph(
                    "K. D. K. College of Engineering, Nagpur  |  Generated: " + report.generatedAt() + "  |  Filters: " + filterLabel,
                    subtitleFont
            );
            meta.setSpacingAfter(12);
            doc.add(meta);

            // Summary KPI Table
            PdfPTable kpiTable = new PdfPTable(5);
            kpiTable.setWidthPercentage(100);
            kpiTable.setSpacingAfter(14);
            addKpiCell(kpiTable, "TOTAL APPLIED", String.valueOf(report.summary().totalApplications()), bluePrimary, lightBlue, borderGray);
            addKpiCell(kpiTable, "APPROVED", String.valueOf(report.summary().approvedCount()), greenText, new Color(240, 253, 244), borderGray);
            addKpiCell(kpiTable, "REJECTED", String.valueOf(report.summary().rejectedCount()), redText, new Color(254, 242, 242), borderGray);
            addKpiCell(kpiTable, "WITH HOD", String.valueOf(report.summary().withHodCount()), bluePrimary, lightBlue, borderGray);
            addKpiCell(kpiTable, "PENDING (CI)", String.valueOf(report.summary().pendingCount()), new Color(180, 83, 9), new Color(254, 252, 232), borderGray);
            doc.add(kpiTable);

            // Branch-wise Summary
            Paragraph branchHeading = new Paragraph("1. Branch-wise Summary & Certificate Breakdown", sectionFont);
            branchHeading.setSpacingAfter(6);
            doc.add(branchHeading);

            PdfPTable branchTable = new PdfPTable(new float[]{3.2f, 1.0f, 1.0f, 1.0f, 1.1f, 1.0f, 3.5f});
            branchTable.setWidthPercentage(100);
            branchTable.setSpacingAfter(16);
            for (String h : List.of("Branch / Department", "Total", "Approved", "Rejected", "With HOD", "Pending", "Certificates by Type")) {
                addHeaderCell(branchTable, h, bluePrimary, headerFont);
            }

            int bIdx = 0;
            for (BranchSummaryDto b : report.branchBreakdown()) {
                Color bg = bIdx++ % 2 == 0 ? Color.WHITE : altRow;
                addBodyCell(branchTable, b.branch(), cellBold, bg, borderGray, Element.ALIGN_LEFT);
                addBodyCell(branchTable, String.valueOf(b.total()), cellBold, bg, borderGray, Element.ALIGN_CENTER);
                addBodyCell(branchTable, String.valueOf(b.approved()), new Font(Font.HELVETICA, 7.5f, Font.BOLD, greenText), bg, borderGray, Element.ALIGN_CENTER);
                addBodyCell(branchTable, String.valueOf(b.rejected()), new Font(Font.HELVETICA, 7.5f, Font.BOLD, redText), bg, borderGray, Element.ALIGN_CENTER);
                addBodyCell(branchTable, String.valueOf(b.withHod()), cellFont, bg, borderGray, Element.ALIGN_CENTER);
                addBodyCell(branchTable, String.valueOf(b.pending()), cellFont, bg, borderGray, Element.ALIGN_CENTER);
                addBodyCell(branchTable, formatTypeMap(b.byType()), cellFont, bg, borderGray, Element.ALIGN_LEFT);
            }
            if (report.branchBreakdown().isEmpty()) {
                PdfPCell empty = new PdfPCell(new Phrase("No records found for selected filters.", cellFont));
                empty.setColspan(7);
                empty.setPadding(8);
                empty.setHorizontalAlignment(Element.ALIGN_CENTER);
                branchTable.addCell(empty);
            }
            doc.add(branchTable);

            // Detailed Records Table
            Paragraph detailHeading = new Paragraph("2. Detailed Application Records (" + report.records().size() + ")", sectionFont);
            detailHeading.setSpacingAfter(6);
            doc.add(detailHeading);

            PdfPTable detailTable = new PdfPTable(new float[]{1.8f, 1.3f, 0.9f, 2.0f, 2.2f, 1.4f, 1.3f, 2.0f});
            detailTable.setWidthPercentage(100);
            detailTable.setHeaderRows(1);
            for (String h : List.of("Ref ID", "Date", "Time", "Student", "Branch / Sec", "Certificate", "Status", "Purpose")) {
                addHeaderCell(detailTable, h, bluePrimary, headerFont);
            }

            int rIdx = 0;
            for (RecordRowDto row : report.records()) {
                Color bg = rIdx++ % 2 == 0 ? Color.WHITE : altRow;
                addBodyCell(detailTable, row.refId(), cellBold, bg, borderGray, Element.ALIGN_LEFT);
                addBodyCell(detailTable, row.createdDate(), cellFont, bg, borderGray, Element.ALIGN_LEFT);
                addBodyCell(detailTable, row.createdTime(), cellFont, bg, borderGray, Element.ALIGN_LEFT);
                addBodyCell(detailTable, row.studentName(), cellFont, bg, borderGray, Element.ALIGN_LEFT);
                addBodyCell(detailTable, row.branch() + " (" + row.section() + ")", cellFont, bg, borderGray, Element.ALIGN_LEFT);
                addBodyCell(detailTable, row.documentType(), cellFont, bg, borderGray, Element.ALIGN_LEFT);
                addBodyCell(detailTable, prettyStatus(row.status()), statusFont(row.status(), greenText, redText, bluePrimary), bg, borderGray, Element.ALIGN_CENTER);
                addBodyCell(detailTable, row.purpose(), cellFont, bg, borderGray, Element.ALIGN_LEFT);
            }
            if (report.records().isEmpty()) {
                PdfPCell empty = new PdfPCell(new Phrase("No application records match the selected filters.", cellFont));
                empty.setColspan(8);
                empty.setPadding(8);
                empty.setHorizontalAlignment(Element.ALIGN_CENTER);
                detailTable.addCell(empty);
            }
            doc.add(detailTable);
            doc.close();

            return new ExportedFile(filename, "application/pdf", out.toByteArray());
        } catch (Exception e) {
            throw new RuntimeException("Failed to generate PDF report", e);
        }
    }

    public ExportedFile exportXlsx(String branchFilter, String statusFilter, String typeFilter) {
        RecordsReportDto report = buildReport(branchFilter, statusFilter, typeFilter);
        String filename = "collegedocs-records-" + FILE_DATE_FMT.format(Instant.now()) + ".xlsx";

        try (XSSFWorkbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            CellStyle headerStyle = workbook.createCellStyle();
            headerStyle.setFillForegroundColor(new XSSFColor(new byte[]{37, 99, (byte) 235}, null));
            headerStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            headerStyle.setAlignment(HorizontalAlignment.CENTER);
            headerStyle.setBorderBottom(BorderStyle.THIN);
            XSSFFont headerFont = workbook.createFont();
            headerFont.setBold(true);
            headerFont.setColor(IndexedColors.WHITE.getIndex());
            headerStyle.setFont(headerFont);

            CellStyle titleStyle = workbook.createCellStyle();
            XSSFFont titleFont = workbook.createFont();
            titleFont.setBold(true);
            titleFont.setFontHeightInPoints((short) 13);
            titleFont.setColor(new XSSFColor(new byte[]{37, 99, (byte) 235}, null));
            titleStyle.setFont(titleFont);

            // Sheet 1: Branch Summary
            Sheet summarySheet = workbook.createSheet("Branch Summary");
            Row sTitle = summarySheet.createRow(0);
            sTitle.createCell(0).setCellValue("CollegeDocs - Branch-wise Certificate Summary");
            sTitle.getCell(0).setCellStyle(titleStyle);
            summarySheet.createRow(1).createCell(0).setCellValue(
                    "Generated: " + report.generatedAt() + " | Filters: " + buildFilterLabel(branchFilter, statusFilter, typeFilter)
            );

            List<String> allTypes = new ArrayList<>(report.certificateTypeSummary().keySet());
            Row shRow = summarySheet.createRow(3);
            List<String> sumCols = new ArrayList<>(List.of("Branch / Department", "Total Applied", "Approved", "Rejected", "With HOD", "Pending (CI)"));
            sumCols.addAll(allTypes);
            for (int c = 0; c < sumCols.size(); c++) {
                var cell = shRow.createCell(c);
                cell.setCellValue(sumCols.get(c));
                cell.setCellStyle(headerStyle);
            }

            int sr = 4;
            for (BranchSummaryDto b : report.branchBreakdown()) {
                Row row = summarySheet.createRow(sr++);
                row.createCell(0).setCellValue(b.branch());
                row.createCell(1).setCellValue(b.total());
                row.createCell(2).setCellValue(b.approved());
                row.createCell(3).setCellValue(b.rejected());
                row.createCell(4).setCellValue(b.withHod());
                row.createCell(5).setCellValue(b.pending());
                for (int t = 0; t < allTypes.size(); t++) {
                    row.createCell(6 + t).setCellValue(b.byType().getOrDefault(allTypes.get(t), 0L));
                }
            }
            Row totRow = summarySheet.createRow(sr);
            totRow.createCell(0).setCellValue("TOTAL");
            totRow.createCell(1).setCellValue(report.summary().totalApplications());
            totRow.createCell(2).setCellValue(report.summary().approvedCount());
            totRow.createCell(3).setCellValue(report.summary().rejectedCount());
            totRow.createCell(4).setCellValue(report.summary().withHodCount());
            totRow.createCell(5).setCellValue(report.summary().pendingCount());
            for (int t = 0; t < allTypes.size(); t++) {
                totRow.createCell(6 + t).setCellValue(report.certificateTypeSummary().getOrDefault(allTypes.get(t), 0L));
            }
            summarySheet.createFreezePane(0, 4);
            for (int c = 0; c < sumCols.size(); c++) {
                summarySheet.autoSizeColumn(c);
            }

            // Sheet 2: Detailed Records
            Sheet detailSheet = workbook.createSheet("Detailed Records");
            String[] dHeaders = {
                    "Ref ID", "Date", "Time", "Student Name", "Email", "College ID", "Roll Number",
                    "Branch", "Section", "Course", "Year", "Semester", "Session",
                    "Certificate Type", "Attendance %", "Status", "Purpose", "CI Remark", "HOD Remark"
            };
            Row dhRow = detailSheet.createRow(0);
            for (int c = 0; c < dHeaders.length; c++) {
                var cell = dhRow.createCell(c);
                cell.setCellValue(dHeaders[c]);
                cell.setCellStyle(headerStyle);
            }

            int dr = 1;
            for (RecordRowDto r : report.records()) {
                Row row = detailSheet.createRow(dr++);
                row.createCell(0).setCellValue(r.refId());
                row.createCell(1).setCellValue(r.createdDate());
                row.createCell(2).setCellValue(r.createdTime());
                row.createCell(3).setCellValue(r.studentName());
                row.createCell(4).setCellValue(r.studentEmail());
                row.createCell(5).setCellValue(r.collegeId());
                row.createCell(6).setCellValue(r.rollNumber());
                row.createCell(7).setCellValue(r.branch());
                row.createCell(8).setCellValue(r.section());
                row.createCell(9).setCellValue(r.course());
                row.createCell(10).setCellValue(r.yearOfStudy());
                row.createCell(11).setCellValue(r.semester());
                row.createCell(12).setCellValue(r.academicSession());
                row.createCell(13).setCellValue(r.documentType());
                if (r.attendancePercentage() != null) {
                    row.createCell(14).setCellValue(r.attendancePercentage());
                } else {
                    row.createCell(14).setCellValue("");
                }
                row.createCell(15).setCellValue(prettyStatus(r.status()));
                row.createCell(16).setCellValue(r.purpose());
                row.createCell(17).setCellValue(r.classInchargeComment());
                row.createCell(18).setCellValue(r.hodComment());
            }
            detailSheet.createFreezePane(0, 1);
            for (int c = 0; c < dHeaders.length; c++) {
                detailSheet.autoSizeColumn(c);
            }

            workbook.write(out);
            return new ExportedFile(
                    filename,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    out.toByteArray()
            );
        } catch (Exception e) {
            throw new RuntimeException("Failed to generate XLSX report", e);
        }
    }

    public ExportedFile exportCsv(String branchFilter, String statusFilter, String typeFilter) {
        RecordsReportDto report = buildReport(branchFilter, statusFilter, typeFilter);
        String filename = "collegedocs-records-" + FILE_DATE_FMT.format(Instant.now()) + ".csv";

        StringBuilder sb = new StringBuilder();
        sb.append('\uFEFF'); // UTF-8 BOM for clean Excel opening
        sb.append("CollegeDocs - Overall Certificate Records Report\n");
        sb.append("Generated,").append(csv(report.generatedAt())).append("\n\n");

        // Branch summary block
        sb.append("BRANCH SUMMARY\n");
        sb.append("Branch,Total Applied,Approved,Rejected,With HOD,Pending (CI),Certificates by Type\n");
        for (BranchSummaryDto b : report.branchBreakdown()) {
            sb.append(csv(b.branch())).append(',')
              .append(b.total()).append(',')
              .append(b.approved()).append(',')
              .append(b.rejected()).append(',')
              .append(b.withHod()).append(',')
              .append(b.pending()).append(',')
              .append(csv(formatTypeMap(b.byType()))).append('\n');
        }
        sb.append("TOTAL,")
          .append(report.summary().totalApplications()).append(',')
          .append(report.summary().approvedCount()).append(',')
          .append(report.summary().rejectedCount()).append(',')
          .append(report.summary().withHodCount()).append(',')
          .append(report.summary().pendingCount()).append(",\n\n");

        // Detailed records block
        sb.append("DETAILED RECORDS\n");
        sb.append("Ref ID,Date,Time,Student Name,Email,College ID,Roll Number,Branch,Section,Course,Year,Semester,Session,Certificate Type,Attendance %,Status,Purpose,CI Remark,HOD Remark\n");
        for (RecordRowDto r : report.records()) {
            sb.append(csv(r.refId())).append(',')
              .append(csv(r.createdDate())).append(',')
              .append(csv(r.createdTime())).append(',')
              .append(csv(r.studentName())).append(',')
              .append(csv(r.studentEmail())).append(',')
              .append(csv(r.collegeId())).append(',')
              .append(csv(r.rollNumber())).append(',')
              .append(csv(r.branch())).append(',')
              .append(csv(r.section())).append(',')
              .append(csv(r.course())).append(',')
              .append(csv(r.yearOfStudy())).append(',')
              .append(csv(r.semester())).append(',')
              .append(csv(r.academicSession())).append(',')
              .append(csv(r.documentType())).append(',')
              .append(r.attendancePercentage() != null ? r.attendancePercentage() : "").append(',')
              .append(csv(prettyStatus(r.status()))).append(',')
              .append(csv(r.purpose())).append(',')
              .append(csv(r.classInchargeComment())).append(',')
              .append(csv(r.hodComment())).append('\n');
        }

        return new ExportedFile(filename, "text/csv; charset=UTF-8", sb.toString().getBytes(StandardCharsets.UTF_8));
    }

    private void addKpiCell(PdfPTable table, String label, String value, Color fg, Color bg, Color border) {
        PdfPCell cell = new PdfPCell();
        cell.setBackgroundColor(bg);
        cell.setBorderColor(border);
        cell.setPadding(8);
        Paragraph pLabel = new Paragraph(label, new Font(Font.HELVETICA, 7, Font.BOLD, Color.GRAY));
        pLabel.setAlignment(Element.ALIGN_CENTER);
        Paragraph pVal = new Paragraph(value, new Font(Font.HELVETICA, 14, Font.BOLD, fg));
        pVal.setAlignment(Element.ALIGN_CENTER);
        cell.addElement(pLabel);
        cell.addElement(pVal);
        table.addCell(cell);
    }

    private void addHeaderCell(PdfPTable table, String text, Color bg, Font font) {
        PdfPCell cell = new PdfPCell(new Phrase(text, font));
        cell.setBackgroundColor(bg);
        cell.setBorderColor(bg);
        cell.setPadding(5);
        cell.setHorizontalAlignment(Element.ALIGN_CENTER);
        table.addCell(cell);
    }

    private void addBodyCell(PdfPTable table, String text, Font font, Color bg, Color border, int align) {
        PdfPCell cell = new PdfPCell(new Phrase(text != null ? text : "-", font));
        cell.setBackgroundColor(bg);
        cell.setBorderColor(border);
        cell.setPadding(4.5f);
        cell.setHorizontalAlignment(align);
        table.addCell(cell);
    }

    private Font statusFont(String status, Color green, Color red, Color blue) {
        Color c = switch (status) {
            case Constants.Status.HOD_APPROVED -> green;
            case Constants.Status.REJECTED -> red;
            case Constants.Status.CLASS_INCHARGE_APPROVED -> blue;
            default -> new Color(180, 83, 9);
        };
        return new Font(Font.HELVETICA, 7.2f, Font.BOLD, c);
    }

    private String resolveBranch(RequestEntity r) {
        if (r.getBranch() != null && !r.getBranch().isBlank()) return r.getBranch();
        if (r.getStudent() != null && r.getStudent().getBranch() != null && !r.getStudent().getBranch().isBlank()) {
            return r.getStudent().getBranch();
        }
        return "Unspecified";
    }

    private String resolveType(RequestEntity r) {
        return r.getType() != null && !r.getType().isBlank() ? r.getType() : "Other";
    }

    private boolean matchesFilter(String actual, String filter) {
        if (filter == null || filter.isBlank() || "ALL".equalsIgnoreCase(filter.trim())) return true;
        return actual != null && actual.equalsIgnoreCase(filter.trim());
    }

    private String formatTypeMap(Map<String, Long> byType) {
        if (byType == null || byType.isEmpty()) return "-";
        List<String> parts = new ArrayList<>();
        byType.forEach((k, v) -> parts.add(k + ": " + v));
        return String.join(", ", parts);
    }

    private String prettyStatus(String status) {
        return switch (status) {
            case Constants.Status.HOD_APPROVED -> "Approved";
            case Constants.Status.CLASS_INCHARGE_APPROVED -> "With HOD";
            case Constants.Status.REJECTED -> "Rejected";
            default -> "Pending (CI)";
        };
    }

    private String buildFilterLabel(String branch, String status, String type) {
        String b = branch == null || branch.isBlank() || "ALL".equalsIgnoreCase(branch) ? "All Branches" : branch;
        String s = status == null || status.isBlank() || "ALL".equalsIgnoreCase(status) ? "All Statuses" : prettyStatus(status);
        String t = type == null || type.isBlank() || "ALL".equalsIgnoreCase(type) ? "All Certificates" : type;
        return b + " / " + s + " / " + t;
    }

    private String csv(String value) {
        if (value == null) return "";
        String cleaned = value.replace("\r", " ").replace("\n", " ");
        if (cleaned.contains(",") || cleaned.contains("\"")) {
            return "\"" + cleaned.replace("\"", "\"\"") + "\"";
        }
        return cleaned;
    }

    private static class BranchAccumulator {
        final String branch;
        long total;
        long approved;
        long rejected;
        long pending;
        long withHod;
        final Map<String, Long> byType = new TreeMap<>();
        BranchAccumulator(String branch) { this.branch = branch; }
    }

    public record SummaryDto(long totalApplications, long approvedCount, long rejectedCount, long pendingCount, long withHodCount) {}
    public record BranchSummaryDto(String branch, long total, long approved, long rejected, long pending, long withHod, Map<String, Long> byType) {}
    public record RecordRowDto(
            String id, String refId, String createdDate, String createdTime,
            String studentName, String studentEmail, String collegeId, String rollNumber,
            String branch, String section, String course, String yearOfStudy, String semester, String academicSession,
            String documentType, Double attendancePercentage, String status, String purpose,
            String classInchargeComment, String hodComment
    ) {}
    public record RecordsReportDto(
            String generatedAt,
            SummaryDto summary,
            List<BranchSummaryDto> branchBreakdown,
            Map<String, Long> certificateTypeSummary,
            List<String> availableBranches,
            List<String> availableTypes,
            List<RecordRowDto> records
    ) {}
    public record ExportedFile(String filename, String contentType, byte[] bytes) {}
}
