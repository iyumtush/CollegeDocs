package com.collegedocs.storage;

import com.cloudinary.Cloudinary;
import com.cloudinary.utils.ObjectUtils;
import com.collegedocs.common.ApiException;
import com.collegedocs.config.AppProperties;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.util.Map;

@Service
public class CloudinaryService {
    private final AppProperties.Cloudinary cfg;
    private volatile Cloudinary client;

    public CloudinaryService(AppProperties props) {
        this.cfg = props.cloudinary();
    }

    public String getCloudName() {
        return cfg != null && cfg.cloudName() != null ? cfg.cloudName() : "";
    }

    private Cloudinary getClient() {
        if (cfg == null || isBlank(cfg.cloudName()) || isBlank(cfg.apiKey()) || isBlank(cfg.apiSecret())) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Cloudinary environment variables are missing");
        }
        if (client == null) {
            synchronized (this) {
                if (client == null) {
                    client = new Cloudinary(ObjectUtils.asMap(
                            "cloud_name", cfg.cloudName(),
                            "api_key", cfg.apiKey(),
                            "api_secret", cfg.apiSecret(),
                            "secure", true
                    ));
                }
            }
        }
        return client;
    }

    @SuppressWarnings("unchecked")
    public String uploadImage(byte[] bytes, String folder) {
        try {
            Map<String, Object> result = getClient().uploader().upload(bytes, ObjectUtils.asMap(
                    "folder", folder,
                    "resource_type", "image"
            ));
            return String.valueOf(result.get("secure_url"));
        } catch (IOException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to upload image to Cloudinary");
        }
    }

    @SuppressWarnings("unchecked")
    public String uploadRawPdf(byte[] pdfBytes, String certificateId) {
        try {
            String publicId = certificateId.toLowerCase().endsWith(".pdf")
                    ? certificateId
                    : certificateId + ".pdf";
            Map<String, Object> result = getClient().uploader().upload(pdfBytes, ObjectUtils.asMap(
                    "resource_type", "raw",
                    "folder", "certificates",
                    "public_id", publicId,
                    "overwrite", true
            ));
            return String.valueOf(result.get("secure_url"));
        } catch (IOException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to upload certificate PDF to Cloudinary");
        }
    }

    private boolean isBlank(String val) {
        return val == null || val.isBlank();
    }
}
