package com.asmrblock.iap;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.PrivateKey;
import java.security.Signature;
import java.security.spec.PKCS8EncodedKeySpec;
import java.util.Base64;

/**
 * 스토어 서버에 보낼 서명(JWT) 만들기. 구글 = RS256(서비스 계정 키), 애플 = ES256(.p8 키).
 * 키는 둘 다 PKCS#8 PEM ("-----BEGIN PRIVATE KEY-----")
 */
final class StoreKeys {

    private static final Base64.Encoder URL = Base64.getUrlEncoder().withoutPadding();

    private StoreKeys() {
    }

    static String base64Url(String text) {
        return URL.encodeToString(text.getBytes(StandardCharsets.UTF_8));
    }

    /** PEM 글자 → 개인 키 (algorithm = "RSA" 또는 "EC") */
    static PrivateKey privateKey(String pem, String algorithm) throws GeneralSecurityException {
        String body = pem.replaceAll("-----(BEGIN|END) [A-Z ]*PRIVATE KEY-----", "").replaceAll("\\s", "");
        byte[] der = Base64.getDecoder().decode(body);
        return KeyFactory.getInstance(algorithm).generatePrivate(new PKCS8EncodedKeySpec(der));
    }

    /**
     * header.claims를 서명해 JWT 한 줄로. ES256은 JWT가 원하는 R||S 64바이트 모양(P1363)으로 서명
     */
    static String sign(String headerJson, String claimsJson, PrivateKey key) throws GeneralSecurityException {
        String input = base64Url(headerJson) + "." + base64Url(claimsJson);
        Signature signer = Signature.getInstance("EC".equals(key.getAlgorithm()) ? "SHA256withECDSAinP1363Format" : "SHA256withRSA");
        signer.initSign(key);
        signer.update(input.getBytes(StandardCharsets.US_ASCII));
        return input + "." + URL.encodeToString(signer.sign());
    }

    /** JWS(점 셋으로 나뉜 글자)의 가운데 내용(JSON) */
    static String payload(String jws) {
        String[] parts = jws.split("\\.");
        if (parts.length != 3) {
            throw new IllegalArgumentException("JWS 모양이 아니에요.");
        }
        return new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8);
    }
}
