package com.collegedocs.security;

public record AuthenticatedUser(
        String userId,
        String role,
        String branch,
        String section
) {}
