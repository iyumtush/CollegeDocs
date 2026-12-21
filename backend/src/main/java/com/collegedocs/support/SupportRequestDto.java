package com.collegedocs.support;

public record SupportRequestDto(
        String name,
        String email,
        String title,
        String description,
        String screenshotUrl
) {}
