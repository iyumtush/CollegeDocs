package com.collegedocs.common;

public final class Constants {
    private Constants() {}

    public static final class Role {
        public static final String STUDENT = "STUDENT";
        public static final String CLASS_INCHARGE = "CLASS_INCHARGE";
        public static final String HOD = "HOD";
        public static final String ADMIN = "ADMIN";
        public static final String FACULTY = "FACULTY";
        private Role() {}
    }

    public static final class Status {
        public static final String PENDING = "PENDING";
        public static final String CLASS_INCHARGE_APPROVED = "CLASS_INCHARGE_APPROVED";
        public static final String HOD_APPROVED = "HOD_APPROVED";
        public static final String REJECTED = "REJECTED";
        private Status() {}
    }

    public static final class VerificationStatus {
        public static final String PENDING = "PENDING";
        public static final String APPROVED = "APPROVED";
        public static final String REJECTED = "REJECTED";
        private VerificationStatus() {}
    }
}
