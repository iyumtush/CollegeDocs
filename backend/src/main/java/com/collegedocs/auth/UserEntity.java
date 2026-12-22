package com.collegedocs.auth;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "User")
public class UserEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", nullable = false, updatable = false)
    private String id;

    @Column(name = "name")
    private String name;

    @Column(name = "email", nullable = false, unique = true)
    private String email;

    @Column(name = "passwordHash", nullable = false)
    private String passwordHash;

    @Column(name = "role", nullable = false)
    private String role = "STUDENT";

    @Column(name = "branch")
    private String branch;

    @Column(name = "section")
    private String section;

    @Column(name = "collegeId")
    private String collegeId;

    @Column(name = "rollNumber")
    private String rollNumber;

    @Column(name = "course")
    private String course;

    @Column(name = "yearOfStudy")
    private String yearOfStudy;

    @Column(name = "employeeId")
    private String employeeId;

    @Column(name = "createdAt", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "otp")
    private String otp;

    @Column(name = "otpExpiry")
    private Instant otpExpiry;

    @Column(name = "verificationStatus", nullable = false)
    private String verificationStatus = "APPROVED";

    @Column(name = "verifiedAt")
    private Instant verifiedAt;

    @Column(name = "verificationNote")
    private String verificationNote;

    @Column(name = "domainUnverified", nullable = false)
    private boolean domainUnverified = false;

    @Column(name = "emailDomain")
    private String emailDomain;

    @PrePersist
    public void prePersist() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
        if (this.role == null || this.role.isBlank()) {
            this.role = "STUDENT";
        }
        if (this.verificationStatus == null || this.verificationStatus.isBlank()) {
            this.verificationStatus = "APPROVED";
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }

    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }

    public String getBranch() { return branch; }
    public void setBranch(String branch) { this.branch = branch; }

    public String getSection() { return section; }
    public void setSection(String section) { this.section = section; }

    public String getCollegeId() { return collegeId; }
    public void setCollegeId(String collegeId) { this.collegeId = collegeId; }

    public String getRollNumber() { return rollNumber; }
    public void setRollNumber(String rollNumber) { this.rollNumber = rollNumber; }

    public String getCourse() { return course; }
    public void setCourse(String course) { this.course = course; }

    public String getYearOfStudy() { return yearOfStudy; }
    public void setYearOfStudy(String yearOfStudy) { this.yearOfStudy = yearOfStudy; }

    public String getEmployeeId() { return employeeId; }
    public void setEmployeeId(String employeeId) { this.employeeId = employeeId; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public String getOtp() { return otp; }
    public void setOtp(String otp) { this.otp = otp; }

    public Instant getOtpExpiry() { return otpExpiry; }
    public void setOtpExpiry(Instant otpExpiry) { this.otpExpiry = otpExpiry; }

    public String getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(String verificationStatus) { this.verificationStatus = verificationStatus; }

    public Instant getVerifiedAt() { return verifiedAt; }
    public void setVerifiedAt(Instant verifiedAt) { this.verifiedAt = verifiedAt; }

    public String getVerificationNote() { return verificationNote; }
    public void setVerificationNote(String verificationNote) { this.verificationNote = verificationNote; }

    public boolean isDomainUnverified() { return domainUnverified; }
    public void setDomainUnverified(boolean domainUnverified) { this.domainUnverified = domainUnverified; }

    public String getEmailDomain() { return emailDomain; }
    public void setEmailDomain(String emailDomain) { this.emailDomain = emailDomain; }
}
