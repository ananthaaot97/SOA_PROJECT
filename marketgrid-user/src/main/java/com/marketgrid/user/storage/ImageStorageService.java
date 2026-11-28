package com.marketgrid.user.storage;

import org.springframework.core.io.Resource;
import org.springframework.web.multipart.MultipartFile;

public interface ImageStorageService {
    StoredImageResult storeProfileImage(MultipartFile file, Long ownerId);
    LoadedImageResource loadProfileImage(String filename);
    void deleteByPublicUrl(String publicUrl);

    record StoredImageResult(String filename, String publicUrl) {}
    record LoadedImageResource(Resource resource, String contentType) {}
}
