package com.marketgrid.vendor.storage;

import org.springframework.core.io.Resource;
import org.springframework.web.multipart.MultipartFile;

public interface ImageStorageService {
    StoredImageResult storeLogo(MultipartFile file, Long ownerId);
    LoadedImageResource loadLogo(String filename);
    void deleteByPublicUrl(String publicUrl);

    record StoredImageResult(String filename, String publicUrl) {}
    record LoadedImageResource(Resource resource, String contentType) {}
}
