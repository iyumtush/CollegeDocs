package com.collegedocs.certificate;

import com.collegedocs.storage.CloudinaryService;
import com.google.zxing.BarcodeFormat;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.lowagie.text.*;
import com.lowagie.text.pdf.ColumnText;
import com.lowagie.text.pdf.PdfContentByte;
import com.lowagie.text.pdf.PdfWriter;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

@Service
public class CertificateService {
    private static final Logger log = LoggerFactory.getLogger(CertificateService.class);
    private static final Color MAROON = new Color(128, 0, 0);
    private static final Color BLUE = new Color(0, 0, 255);
    private static final Color DARK_GREEN = new Color(0, 100, 0);
    private static final Color VERIFIED_GREEN = new Color(0, 128, 0);
    private static final Color GRAY = new Color(107, 114, 128);

    private final CloudinaryService cloudinaryService;

    public CertificateService(CloudinaryService cloudinaryService) {
        this.cloudinaryService = cloudinaryService;
    }

    public String generateAndUpload(CertificateData data) {
        String verificationUrl = buildVerificationUrl(data.certificateId());
        byte[] pdfBytes = renderPdfBytes(data, verificationUrl);
        return cloudinaryService.uploadRawPdf(pdfBytes, data.certificateId());
    }

    public String buildVerificationUrl(String certificateId) {
        String filename = certificateId.toLowerCase().endsWith(".pdf")
                ? certificateId
                : certificateId + ".pdf";
        return "https://res.cloudinary.com/" + cloudinaryService.getCloudName()
                + "/raw/upload/certificates/" + filename;
    }

    public byte[] renderPdfBytes(CertificateData data, String qrTargetUrl) {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document document = new Document(PageSize.A4, 40, 40, 40, 40);
            PdfWriter writer = PdfWriter.getInstance(document, out);
            document.open();

            PdfContentByte cb = writer.getDirectContent();
            float pageHeight = PageSize.A4.getHeight(); // 842pt

            // Outer Double Maroon Borders (matching PDFKit 595x842 coordinates)
            cb.saveState();
            cb.setColorStroke(MAROON);
            cb.setLineWidth(2.5f);
            cb.rectangle(20, pageHeight - 820, 555, 800);
            cb.stroke();
            cb.setLineWidth(0.8f);
            cb.rectangle(24, pageHeight - 816, 547, 792);
            cb.stroke();
            cb.restoreState();

            Font helvBold8 = new Font(Font.HELVETICA, 8.5f, Font.BOLD, Color.BLACK);
            Font helvBold9 = new Font(Font.HELVETICA, 9f, Font.BOLD, Color.BLACK);
            Font helvBold10 = new Font(Font.HELVETICA, 10f, Font.BOLD, Color.BLACK);
            Font helvBold11 = new Font(Font.HELVETICA, 11f, Font.BOLD, Color.BLACK);
            Font helv7 = new Font(Font.HELVETICA, 7f, Font.NORMAL, Color.BLACK);
            Font helv8 = new Font(Font.HELVETICA, 8f, Font.NORMAL, Color.BLACK);
            Font helv9 = new Font(Font.HELVETICA, 9f, Font.NORMAL, Color.BLACK);
            Font helvGray7 = new Font(Font.HELVETICA, 7f, Font.NORMAL, GRAY);
            Font helvBoldItalic8 = new Font(Font.HELVETICA, 8f, Font.BOLDITALIC, Color.BLACK);
            Font helvBoldItalicBlue = new Font(Font.HELVETICA, 8.5f, Font.BOLDITALIC, BLUE);
            Font timesBoldMaroon16 = new Font(Font.TIMES_ROMAN, 16f, Font.BOLD, MAROON);
            Font timesBold18Under = new Font(Font.TIMES_ROMAN, 18f, Font.BOLD | Font.UNDERLINE, Color.BLACK);
            Font timesBold12Under = new Font(Font.TIMES_ROMAN, 12f, Font.BOLD | Font.UNDERLINE, Color.BLACK);
            Font timesRoman12 = new Font(Font.TIMES_ROMAN, 12f, Font.NORMAL, Color.BLACK);
            Font timesBold12 = new Font(Font.TIMES_ROMAN, 12f, Font.BOLD, Color.BLACK);

            // Top Left Banner
            drawAlignedText(cb, new Phrase("Grade - A", helvBold8), 35, pageHeight - 44, 80, Element.ALIGN_CENTER);
            Image logo = loadAssetImage("assets/logo.png");
            if (logo != null) {
                logo.scaleToFit(50, 50);
                logo.setAbsolutePosition(50, pageHeight - 98);
                document.add(logo);
            }
            drawAlignedText(cb, new Phrase("Estd : 1984", helvBold8), 35, pageHeight - 112, 80, Element.ALIGN_CENTER);

            // Top Right Banner
            drawAlignedText(cb, new Phrase("D.T.E.", helvBold8), 480, pageHeight - 44, 80, Element.ALIGN_CENTER);
            drawAlignedText(cb, new Phrase("College Code", helv8), 480, pageHeight - 56, 80, Element.ALIGN_CENTER);
            drawAlignedText(cb, new Phrase("4147", helvBold9), 480, pageHeight - 68, 80, Element.ALIGN_CENTER);

            // Center Header & Rounded Box
            drawAlignedText(cb, new Phrase("Backward Class Youth Relief Committee's", helvBoldItalic8),
                    120, pageHeight - 40, 355, Element.ALIGN_CENTER);

            cb.saveState();
            cb.setLineWidth(1.2f);
            cb.setColorStroke(Color.BLACK);
            cb.roundRectangle(120, pageHeight - 90, 355, 47, 4);
            cb.stroke();
            cb.restoreState();

            drawAlignedText(cb, new Phrase("K. D. K. COLLEGE OF ENGINEERING", timesBoldMaroon16),
                    120, pageHeight - 61, 355, Element.ALIGN_CENTER);
            drawAlignedText(cb, new Phrase("Great Nag Road, Nandanvan, Nagpur - 440024.", helvBold8),
                    120, pageHeight - 74, 355, Element.ALIGN_CENTER);
            drawAlignedText(cb, new Phrase("(An Autonomous Institute w.e.f. 2024-25)",
                    new Font(Font.HELVETICA, 8.5f, Font.BOLD, BLUE)), 120, pageHeight - 85, 355, Element.ALIGN_CENTER);

            // Accreditation Lines
            drawAlignedText(cb, new Phrase("Accredited by NAAC & NBA (5 Programs)",
                    new Font(Font.HELVETICA, 8.5f, Font.BOLD, MAROON)), 120, pageHeight - 102, 355, Element.ALIGN_CENTER);
            drawAlignedText(cb, new Phrase("Approved by AICTE New Delhi, Directorate of Technical Education, M.S. Mumbai",
                    new Font(Font.HELVETICA, 7.5f, Font.BOLD, DARK_GREEN)), 120, pageHeight - 113, 355, Element.ALIGN_CENTER);
            drawAlignedText(cb, new Phrase("& Affiliated to R.T.M. Nagpur University, Nagpur.",
                    new Font(Font.HELVETICA, 7.5f, Font.BOLD, DARK_GREEN)), 120, pageHeight - 122, 355, Element.ALIGN_CENTER);
            drawAlignedText(cb, new Phrase("Ph.No. : (0712) 2711400, 2711030, Fax : (0712) 2713658", helv7),
                    120, pageHeight - 132, 355, Element.ALIGN_CENTER);
            drawAlignedText(cb, new Phrase("Email : kdkce4147@gmail.com; Web Site : www.kdkce.edu.in", helv7),
                    120, pageHeight - 141, 355, Element.ALIGN_CENTER);

            // Officer Row
            drawAlignedText(cb, new Phrase("Dr. Valsson P. Varghese", helvBold9), 40, pageHeight - 159, 200, Element.ALIGN_LEFT);
            drawAlignedText(cb, new Phrase("Principal", helv9), 40, pageHeight - 170, 200, Element.ALIGN_LEFT);
            drawAlignedText(cb, new Phrase("Dr. Avinash M. Badar", helvBold9), 355, pageHeight - 159, 200, Element.ALIGN_RIGHT);
            drawAlignedText(cb, new Phrase("Vice Principal", helv9), 355, pageHeight - 170, 200, Element.ALIGN_RIGHT);

            // Dividers & Vision Banner
            drawLine(cb, 40, pageHeight - 176, 555, pageHeight - 176, 1.5f, MAROON);
            drawLine(cb, 40, pageHeight - 178, 555, pageHeight - 178, 0.5f, MAROON);
            drawLine(cb, 40, pageHeight - 184, 555, pageHeight - 184, 0.8f, MAROON);
            drawAlignedText(cb, new Phrase("VISION : Service to the Society Through Quality Technical Education", helvBoldItalicBlue),
                    40, pageHeight - 194, 515, Element.ALIGN_CENTER);
            drawLine(cb, 40, pageHeight - 200, 555, pageHeight - 200, 0.8f, MAROON);

            // Ref No & Date Row
            String formattedDate = LocalDate.now().format(DateTimeFormatter.ofPattern("dd/MM/yyyy"));
            String docTypeClean = formatDocType(data.documentType());
            String formattedSession = shortenSession(data.academicSession());
            String[] idParts = data.certificateId().split("-");
            String shortId = idParts.length > 0 ? idParts[idParts.length - 1] : data.certificateId();
            String refNo = "Ref. No.: KDKCE/" + docTypeClean + "/" + shortId + "/" + formattedSession;

            drawAlignedText(cb, new Phrase(refNo, helvBold10), 40, pageHeight - 215, 350, Element.ALIGN_LEFT);
            drawAlignedText(cb, new Phrase("Date : " + formattedDate, helvBold10), 355, pageHeight - 215, 200, Element.ALIGN_RIGHT);
            drawLine(cb, 40, pageHeight - 224, 555, pageHeight - 224, 1.5f, MAROON);

            // Title & Subtitle
            String title = data.documentType().toUpperCase();
            if (!title.endsWith("CERTIFICATE")) {
                title = title + " CERTIFICATE";
            }
            drawAlignedText(cb, new Phrase(title, timesBold18Under), 40, pageHeight - 278, 515, Element.ALIGN_CENTER);
            drawAlignedText(cb, new Phrase("(TO WHOMSOEVER IT MAY CONCERN)", timesBold12Under), 40, pageHeight - 300, 515, Element.ALIGN_CENTER);

            // Body Text
            String studentTitle = (data.studentName().startsWith("Mr.") || data.studentName().startsWith("Ms.") || data.studentName().startsWith("Mrs."))
                    ? data.studentName()
                    : "Mr./Ms. " + data.studentName();
            String fullSession = expandSession(data.academicSession());
            String branchText = nonEmpty(data.branch(), "Engineering");
            String courseText = nonEmpty(data.course(), "B.Tech.");
            String yearText = nonEmpty(data.yearOfStudy(), "1st");
            String courseYearText = courseText + " " + yearText + " year (" + branchText + ")";
            String upperType = data.documentType().toUpperCase();

            Paragraph body = new Paragraph();
            body.setAlignment(Element.ALIGN_JUSTIFIED);
            body.setLeading(22f);

            body.add(new Chunk("This is to certify that ", timesRoman12));
            body.add(new Chunk(studentTitle + " ", timesBold12));
            body.add(new Chunk("is a bonafide student of this institution and is a student of ", timesRoman12));
            body.add(new Chunk(courseYearText + " ", timesBold12));
            body.add(new Chunk("for the session ", timesRoman12));
            body.add(new Chunk(fullSession, timesBold12));

            if (upperType.contains("ATTENDANCE")) {
                String sem = nonEmpty(data.semester(), "1st");
                String att = data.attendancePercentage() != null ? String.valueOf(data.attendancePercentage()) : "N/A";
                body.add(new Chunk(". The student's attendance for the semester ", timesRoman12));
                body.add(new Chunk(sem + " ", timesBold12));
                body.add(new Chunk("is ", timesRoman12));
                body.add(new Chunk(att + "%", timesBold12));
                body.add(new Chunk(".", timesRoman12));
            } else if (upperType.contains("RECOMMENDATION")) {
                body.add(new Chunk(". During his/her tenure, he/she has demonstrated outstanding academic performance, strong diligence, and exemplary conduct. I highly recommend him/her for any future academic endeavors or professional pursuits.", timesRoman12));
            } else if (upperType.contains("CHARACTER")) {
                body.add(new Chunk(". To the best of my knowledge, he/she bears a good moral character and has shown clean conduct during his/her stay at this institution.", timesRoman12));
            } else {
                body.add(new Chunk(".", timesRoman12));
            }

            ColumnText ct = new ColumnText(cb);
            ct.setSimpleColumn(40, pageHeight - 520, 555, pageHeight - 335);
            ct.addElement(body);
            Paragraph p2 = new Paragraph("This certificate is being issued on his/her own request.", timesRoman12);
            p2.setSpacingBefore(18f);
            ct.addElement(p2);
            ct.go();

            // QR Code & Verification Area (Bottom Left)
            Image qrImage = generateQrImage(qrTargetUrl, 120);
            qrImage.scaleToFit(50, 50);
            qrImage.setAbsolutePosition(45, pageHeight - 730);
            document.add(qrImage);

            drawAlignedText(cb, new Phrase("Verification ID:", helvGray7), 45, pageHeight - 742, 180, Element.ALIGN_LEFT);
            drawAlignedText(cb, new Phrase(data.certificateId(),
                    new Font(Font.HELVETICA, 7f, Font.BOLD, Color.BLACK)), 45, pageHeight - 752, 200, Element.ALIGN_LEFT);

            Phrase verifiedPhrase = new Phrase();
            verifiedPhrase.add(new Chunk("Verified", new Font(Font.HELVETICA, 8.5f, Font.BOLD, VERIFIED_GREEN)));
            verifiedPhrase.add(new Chunk(" & Approved Digitally", new Font(Font.HELVETICA, 8.5f, Font.BOLD, BLUE)));
            drawAlignedText(cb, verifiedPhrase, 110, pageHeight - 698, 220, Element.ALIGN_LEFT);
            drawAlignedText(cb, new Phrase("Signed digitally via CollegeDocs system.", helvGray7),
                    110, pageHeight - 710, 220, Element.ALIGN_LEFT);

            // Principal Signature Block (Bottom Right)
            Image sigImage = loadAssetImage("assets/signature_stamp.png");
            if (sigImage == null) {
                sigImage = loadAssetImage("assets/msdsign.png");
            }
            if (sigImage != null) {
                sigImage.scaleToFit(100, 90);
                sigImage.setAbsolutePosition(400, pageHeight - 680);
                document.add(sigImage);
            }

            drawLine(cb, 370, pageHeight - 685, 530, pageHeight - 685, 1f, Color.BLACK);
            drawAlignedText(cb, new Phrase("PRINCIPAL", helvBold11), 370, pageHeight - 700, 160, Element.ALIGN_CENTER);
            drawAlignedText(cb, new Phrase("KDKCE, NAGPUR", helvBold11), 370, pageHeight - 713, 160, Element.ALIGN_CENTER);

            // Footer Disclaimer
            drawAlignedText(cb, new Phrase(
                    "This is a computer generated certificate. QR code can be used for verification.",
                    helvGray7
            ), 60, pageHeight - 778, 480, Element.ALIGN_CENTER);

            document.close();
            return out.toByteArray();
        } catch (Exception e) {
            log.error("PDF generation failed for {}", data.certificateId(), e);
            throw new RuntimeException("Failed to generate certificate PDF", e);
        }
    }

    private Image generateQrImage(String url, int size) throws Exception {
        QRCodeWriter writer = new QRCodeWriter();
        BitMatrix matrix = writer.encode(url, BarcodeFormat.QR_CODE, size, size);
        ByteArrayOutputStream qrOut = new ByteArrayOutputStream();
        MatrixToImageWriter.writeToStream(matrix, "PNG", qrOut);
        return Image.getInstance(qrOut.toByteArray());
    }

    private Image loadAssetImage(String resourcePath) {
        try {
            ClassPathResource resource = new ClassPathResource(resourcePath);
            if (!resource.exists()) {
                return null;
            }
            try (InputStream is = resource.getInputStream()) {
                return Image.getInstance(is.readAllBytes());
            }
        } catch (Exception e) {
            log.warn("Could not load asset {}", resourcePath, e);
            return null;
        }
    }

    private void drawAlignedText(PdfContentByte cb, Phrase phrase, float x, float y, float width, int align) {
        float targetX = switch (align) {
            case Element.ALIGN_CENTER -> x + width / 2f;
            case Element.ALIGN_RIGHT -> x + width;
            default -> x;
        };
        ColumnText.showTextAligned(cb, align, phrase, targetX, y, 0);
    }

    private void drawLine(PdfContentByte cb, float x1, float y1, float x2, float y2, float width, Color color) {
        cb.saveState();
        cb.setLineWidth(width);
        cb.setColorStroke(color);
        cb.moveTo(x1, y1);
        cb.lineTo(x2, y2);
        cb.stroke();
        cb.restoreState();
    }

    private String formatDocType(String type) {
        if (type == null || type.isBlank()) return "Document";
        return type.substring(0, 1).toUpperCase() + type.substring(1).toLowerCase();
    }

    private String shortenSession(String session) {
        String s = nonEmpty(session, "2024-25");
        if (s.contains("-") && s.length() == 9) {
            String[] parts = s.split("-");
            if (parts.length == 2 && parts[1].length() >= 2) {
                return parts[0] + "-" + parts[1].substring(parts[1].length() - 2);
            }
        }
        return s;
    }

    private String expandSession(String session) {
        String s = nonEmpty(session, "2024-2025");
        if (!s.contains("-")) return "2024-2025";
        if (s.length() == 7) {
            String[] parts = s.split("-");
            if (parts.length == 2) {
                return parts[0] + "-20" + parts[1];
            }
        }
        return s;
    }

    private String nonEmpty(String value, String fallback) {
        return value != null && !value.isBlank() ? value : fallback;
    }

    public record CertificateData(
            String studentName,
            String documentType,
            String certificateId,
            String requestId,
            String course,
            String branch,
            String yearOfStudy,
            String academicSession,
            String semester,
            Double attendancePercentage,
            String purpose
    ) {}
}
