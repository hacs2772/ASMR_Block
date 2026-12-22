package com.asmrblock.release;

import org.apache.ibatis.annotations.Mapper;

import java.util.List;

@Mapper
public interface AppReleaseMapper {

    List<AppRelease> findAll();

    /** 한 줄 바꾸기 (platform으로 찾음). 바뀐 줄 수 */
    int update(AppRelease release);
}
