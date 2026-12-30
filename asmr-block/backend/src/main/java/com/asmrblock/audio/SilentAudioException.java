package com.asmrblock.audio;

/** 파일은 읽었는데 거의 아무 소리도 들어 있지 않음 */
public class SilentAudioException extends AudioProcessingException {

    public SilentAudioException() {
        super("소리가 거의 없는 파일입니다."); // i18n-ok
    }
}
