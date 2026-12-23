package com.asmrblock.share;

import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageOutputStream;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.Duration;

/**
 * 공유 링크: /s/{id} = 조합 미리보기 카드용 작은 페이지(사람은 바로 듣기 화면으로), /s/{id}/card.jpg = 카드 그림,
 * /s/b/{id} = 블록, /s/c/{id} = 크리에이터, /s/t?r=tap,rain = 팅글 찾기 결과 (V26).
 * 카드 그림은 사진이라 JPEG (예전에 공유한 링크가 기억하는 card.png 주소도 그대로 열림).
 * 화면(HTML·그림)이라 ApiResponse로 감싸지 않음. 웹 nginx가 /s/ 를 백엔드로 넘김
 */
@RestController
@RequiredArgsConstructor
public class ShareController {

    private static final float JPEG_QUALITY = 0.88f;

    private final ShareService shareService;

    @GetMapping(value = "/s/{playlistId}", produces = MediaType.TEXT_HTML_VALUE + ";charset=UTF-8")
    public ResponseEntity<String> page(@PathVariable Long playlistId) {
        return html(shareService.page(playlistId));
    }

    @GetMapping("/s/{playlistId}/card.{type:jpg|png}")
    public ResponseEntity<byte[]> card(@PathVariable Long playlistId, @PathVariable String type) {
        return picture(shareService.card(playlistId), type);
    }

    /** 블록 공유: 누르면 크리에이터 페이지에서 그 블록이 맨 위에 */
    @GetMapping(value = "/s/b/{blockId}", produces = MediaType.TEXT_HTML_VALUE + ";charset=UTF-8")
    public ResponseEntity<String> blockPage(@PathVariable Long blockId) {
        return html(shareService.blockPage(blockId));
    }

    @GetMapping("/s/b/{blockId}/card.{type:jpg|png}")
    public ResponseEntity<byte[]> blockCard(@PathVariable Long blockId, @PathVariable String type) {
        return picture(shareService.blockCard(blockId), type);
    }

    /** 크리에이터 페이지 공유 */
    @GetMapping(value = "/s/c/{userId}", produces = MediaType.TEXT_HTML_VALUE + ";charset=UTF-8")
    public ResponseEntity<String> creatorPage(@PathVariable Long userId) {
        return html(shareService.creatorPage(userId));
    }

    @GetMapping("/s/c/{userId}/card.{type:jpg|png}")
    public ResponseEntity<byte[]> creatorCard(@PathVariable Long userId, @PathVariable String type) {
        return picture(shareService.creatorCard(userId), type);
    }

    /** 팅글 찾기 결과 공유: r = 좋아한 트리거 묶음 코드 (쉼표로, 앞에서 3개). 누르면 팅글 찾기 테스트 */
    @GetMapping(value = "/s/t", produces = MediaType.TEXT_HTML_VALUE + ";charset=UTF-8")
    public ResponseEntity<String> tinglePage(@RequestParam(name = "r", required = false) String result) {
        return html(shareService.tinglePage(result));
    }

    @GetMapping("/s/t/card.{type:jpg|png}")
    public ResponseEntity<byte[]> tingleCard(@RequestParam(name = "r", required = false) String result, @PathVariable String type) {
        return picture(shareService.tingleCard(result), type);
    }

    private static ResponseEntity<String> html(String body) {
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(Duration.ofMinutes(10)).cachePublic()).body(body);
    }

    private static ResponseEntity<byte[]> picture(BufferedImage image, String type) {
        boolean png = "png".equals(type);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePublic())
                .contentType(png ? MediaType.IMAGE_PNG : MediaType.IMAGE_JPEG)
                .body(encode(image, png ? "png" : "jpeg"));
    }

    private static byte[] encode(BufferedImage image, String format) {
        ImageWriter writer = ImageIO.getImageWritersByFormatName(format).next();
        try (ByteArrayOutputStream out = new ByteArrayOutputStream(); ImageOutputStream stream = ImageIO.createImageOutputStream(out)) {
            ImageWriteParam param = writer.getDefaultWriteParam();
            if (format.equals("jpeg")) {
                param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
                param.setCompressionQuality(JPEG_QUALITY);
            }
            writer.setOutput(stream);
            writer.write(null, new IIOImage(image, null, null), param);
            stream.flush();
            return out.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        } finally {
            writer.dispose();
        }
    }
}
