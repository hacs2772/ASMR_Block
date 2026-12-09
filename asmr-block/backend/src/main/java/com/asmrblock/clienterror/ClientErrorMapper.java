package com.asmrblock.clienterror;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface ClientErrorMapper {

    /** 처음 보는 오류면 새 줄, 있던 오류면 hits +1 · 마지막 모습으로 바꿈 · 해결 표시를 풂 */
    void upsert(ClientError error);

    boolean exists(String fingerprint);

    long countAll();

    /** resolved가 null이면 전부 */
    List<ClientError> findAll(@Param("resolved") Boolean resolved, @Param("offset") int offset, @Param("limit") int limit);

    long count(@Param("resolved") Boolean resolved);

    ClientError findById(Long id);

    void updateResolved(@Param("id") Long id, @Param("resolved") boolean resolved);

    int deleteNotSeenForDays(int days);
}
