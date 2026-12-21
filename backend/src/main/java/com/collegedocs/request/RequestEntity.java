package com.collegedocs.request;

import com.collegedocs.auth.UserEntity;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "Request", indexes = {
        @Index(name = "Request_branch_idx", columnList = "branch")
})
public class RequestEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", nullable = false, updatable = false)
    private String id;

    @Column(name = "studentId", nullable = false)
    private String studentId;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "studentId", insertable = false, updatable = false)
    private UserEntity student;

    @Column(name = "type", nullable = false)
    private String type;

    @Column(name = "reason")
    private String reason;

    @Column(name = "course")
    private String course;

    @Column(name = "yearOfStudy")
    private String yearOfStudy;

    @Column(name = "academicSession")
    private String academicSession;

    @Column(name = "semester")
    private String semester;

    @Column(name = "attendancePercentage")
    private Double attendancePercentage;

    @Column(name = "status", nullable = false)
    private String status = "PENDING";

    @Column(name = "branch")
    private String branch;

    @Column(name = "section")
    private String section;

    @Column(name = "classInchargeComment")
    private String classInchargeComment;

    @Column(name = "hodComment")
    private String hodComment;

    @Column(name = "certificateId")
    private String certificateId;

    @Column(name = "certificateUrl")
    private String certificateUrl;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    public void prePersist() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
        if (this.status == null || this.status.isBlank()) {
            this.status = "PENDING";
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getStudentId() { return studentId; }
    public void setStudentId(String studentId) { this.studentId = studentId; }

    public UserEntity getStudent() { return student; }
    public void setStudent(UserEntity student) { this.student = student; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }

    public String getCourse() { return course; }
    public void setCourse(String course) { this.course = course; }

    public String getYearOfStudy() { return yearOfStudy; }
    public void setYearOfStudy(String yearOfStudy) { this.yearOfStudy = yearOfStudy; }

    public String getAcademicSession() { return academicSession; }
    public void setAcademicSession(String academicSession) { this.academicSession = academicSession; }

    public String getSemester() { return semester; }
    public void setSemester(String semester) { this.semester = semester; }

    public Double getAttendancePercentage() { return attendancePercentage; }
    public void setAttendancePercentage(Double attendancePercentage) { this.attendancePercentage = attendancePercentage; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getBranch() { return branch; }
    public void setBranch(String branch) { this.branch = branch; }

    public String getSection() { return section; }
    public void setSection(String section) { this.section = section; }

    public String getClassInchargeComment() { return classInchargeComment; }
    public void setClassInchargeComment(String classInchargeComment) { this.classInchargeComment = classInchargeComment; }

    public String getHodComment() { return hodComment; }
    public void setHodComment(String hodComment) { this.hodComment = hodComment; }

    public String getCertificateId() { return certificateId; }
    public void setCertificateId(String certificateId) { this.certificateId = certificateId; }

    public String getCertificateUrl() { return certificateUrl; }
    public void setCertificateUrl(String certificateUrl) { this.certificateUrl = certificateUrl; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
