package com.example.carbooking.service;

import com.example.carbooking.exception.BadRequestException;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.*;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/**
 * เก็บไฟล์อัปโหลดลงดิสก์ (ใน Docker คือ volume uploads_data)
 * - รับเฉพาะ jpg/png/webp ขนาดไม่เกิน 5MB
 * - ตรวจชนิดไฟล์จาก "ไบต์แรกของไฟล์" (magic bytes) ไม่เชื่อชื่อไฟล์/Content-Type ที่ client ส่งมา
 * - ตั้งชื่อใหม่เป็น UUID (กัน path traversal และชื่อไฟล์ซ้ำ)
 */
@Service
public class FileStorageService {
    private static final Logger log = LoggerFactory.getLogger(FileStorageService.class);
    public static final long MAX_SIZE = 5L * 1024 * 1024;

    private final Path root;

    public FileStorageService(@Value("${app.upload.dir}") String dir) {
        this.root = Paths.get(dir).toAbsolutePath().normalize();
    }

    public Path getRoot() { return root; }

    /** บันทึกไฟล์ลงโฟลเดอร์ย่อย (เช่น "cars", "slips") แล้วคืน path แบบ relative เช่น "cars/uuid.jpg" */
    public String store(MultipartFile file, String subDir) {
        if (file == null || file.isEmpty()) throw new BadRequestException("ไม่พบไฟล์ที่อัปโหลด");
        if (file.getSize() > MAX_SIZE) throw new BadRequestException("ไฟล์ต้องมีขนาดไม่เกิน 5MB");

        String ext = detectExtension(file);
        String relative = subDir + "/" + UUID.randomUUID() + "." + ext;
        try {
            Path target = resolve(relative);
            Files.createDirectories(target.getParent());
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, target);
            }
        } catch (IOException e) {
            log.error("Cannot store upload", e);
            throw new IllegalStateException("บันทึกไฟล์ไม่สำเร็จ", e);
        }
        return relative;
    }

    public void delete(String relative) {
        if (relative == null) return;
        try {
            Files.deleteIfExists(resolve(relative));
        } catch (IOException | RuntimeException e) {
            log.warn("Cannot delete file {}", relative, e);
        }
    }

    /** แปลง relative path เป็นไฟล์จริง และกันไม่ให้หลุดออกนอกโฟลเดอร์ uploads */
    public Path resolve(String relative) {
        Path p = root.resolve(relative).normalize();
        if (!p.startsWith(root)) throw new IllegalArgumentException("invalid path");
        return p;
    }

    public static String contentTypeOf(String filename) {
        String f = filename.toLowerCase();
        if (f.endsWith(".png")) return "image/png";
        if (f.endsWith(".webp")) return "image/webp";
        return "image/jpeg";
    }

    private String detectExtension(MultipartFile file) {
        byte[] h = new byte[12];
        int n;
        try (InputStream in = file.getInputStream()) {
            n = in.readNBytes(h, 0, h.length);
        } catch (IOException e) {
            throw new BadRequestException("อ่านไฟล์ไม่ได้");
        }
        if (n >= 3 && (h[0] & 0xFF) == 0xFF && (h[1] & 0xFF) == 0xD8 && (h[2] & 0xFF) == 0xFF) return "jpg";
        if (n >= 8 && (h[0] & 0xFF) == 0x89 && h[1] == 'P' && h[2] == 'N' && h[3] == 'G') return "png";
        if (n >= 12 && h[0] == 'R' && h[1] == 'I' && h[2] == 'F' && h[3] == 'F'
                && h[8] == 'W' && h[9] == 'E' && h[10] == 'B' && h[11] == 'P') return "webp";
        throw new BadRequestException("รองรับเฉพาะไฟล์ภาพ jpg, png หรือ webp");
    }
}
