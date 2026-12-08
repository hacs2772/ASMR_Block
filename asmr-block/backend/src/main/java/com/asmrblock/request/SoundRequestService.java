package com.asmrblock.request;

import com.asmrblock.category.CategoryMapper;
import com.asmrblock.category.SoundCategory;
import com.asmrblock.common.ApiException;
import com.asmrblock.common.PageQuery;
import com.asmrblock.common.PageResponse;
import com.asmrblock.i18n.Lang;
import com.asmrblock.request.RequestDtos.Answer;
import com.asmrblock.request.RequestDtos.CreateRequest;
import com.asmrblock.request.RequestDtos.RequestCategory;
import com.asmrblock.request.RequestDtos.SoundRequestResponse;
import com.asmrblock.request.RequestDtos.VoteResponse;
import com.asmrblock.user.Role;
import com.asmrblock.user.UserMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * "이런 소리 들려주세요" 요청판 (V23).
 * 듣는 사람이 한 줄로 요청 → 같은 걸 원하는 사람은 "나도" → 크리에이터가 판매 화면에서 보고 녹음해서
 * 올릴 때 그 요청을 고르면(requestId) 승인될 때 "나도"를 누른 사람들에게 알림
 */
@Service
@RequiredArgsConstructor
public class SoundRequestService {

    static final int MIN_LENGTH = 2;
    static final int MAX_LENGTH = 60;
    /** 한 사람이 하루(24시간)에 올릴 수 있는 요청 수 (관리자는 제한 없음) */
    static final int DAILY_LIMIT = 5;
    private static final Set<String> SORTS = Set.of("popular", "latest", "answered");
    private static final Pattern INVISIBLE = Pattern.compile("[\\p{Cc}\\p{Cf}\\p{Co}\\p{Cn}]");
    private static final Pattern LINK = Pattern.compile("(?i)(https?://|www\\.|\\b[a-z0-9-]+\\.(com|net|org|kr|io|co|me|ly|gg)\\b)");

    private final SoundRequestMapper requestMapper;
    private final CategoryMapper categoryMapper;
    private final UserMapper userMapper;

    public record Created(SoundRequestResponse request, boolean duplicate) {
    }

    @Transactional(readOnly = true)
    public PageResponse<SoundRequestResponse> list(Long viewerId, String sort, PageQuery page) {
        String s = sort != null && SORTS.contains(sort) ? sort : "popular";
        List<SoundRequestRow> rows = requestMapper.findPage(viewerId, s, page.offset(), page.size());
        return PageResponse.of(toResponses(rows, viewerId), page, requestMapper.count(viewerId, s));
    }

    @Transactional(readOnly = true)
    public SoundRequestResponse get(Long id, Long viewerId) {
        return toResponses(List.of(findVisible(id, viewerId)), viewerId).getFirst();
    }

    /** 요청 올리기. 같은 글이 이미 있으면 새로 만들지 않고 그 요청에 "나도" */
    @Transactional
    public Created create(Long userId, CreateRequest request) {
        String text = clean(request.text());
        if (text.length() < MIN_LENGTH || text.length() > MAX_LENGTH) {
            throw ApiException.badRequest("요청은 2~60자로 적어 주세요.");
        }
        if (LINK.matcher(text).find()) {
            throw ApiException.badRequest("요청에는 링크를 넣을 수 없어요.");
        }
        if (request.categoryId() != null) {
            SoundCategory category = categoryMapper.findAnyById(request.categoryId());
            if (category == null || category.getParentId() != null || !Boolean.TRUE.equals(category.getIsActive())) {
                throw ApiException.badRequest("트리거 묶음을 다시 골라 주세요.");
            }
        }
        Long same = requestMapper.findSameText(normalize(text)).orElse(null);
        if (same != null) {
            requestMapper.insertVote(same, userId);
            return new Created(get(same, userId), true);
        }
        boolean admin = userMapper.findById(userId).map(u -> u.getRole() == Role.ADMIN).orElse(false);
        if (!admin && requestMapper.countRecentByUser(userId, 24) >= DAILY_LIMIT) {
            throw ApiException.tooManyRequests("요청은 하루에 %d개까지 올릴 수 있어요.".formatted(DAILY_LIMIT));
        }
        SoundRequestRow row = new SoundRequestRow();
        row.setUserId(userId);
        row.setText(text);
        row.setCategoryId(request.categoryId());
        requestMapper.insert(row);
        requestMapper.insertVote(row.getId(), userId);
        return new Created(get(row.getId(), userId), false);
    }

    @Transactional
    public VoteResponse vote(Long id, Long userId, boolean on) {
        findVisible(id, userId);
        if (on) {
            requestMapper.insertVote(id, userId);
        } else {
            requestMapper.deleteVote(id, userId);
        }
        return new VoteResponse(id, requestMapper.countVotes(id), on);
    }

    /** 내가 쓴 요청 지우기 (답한 블록은 그대로, 요청 표시만 빠짐) */
    @Transactional
    public void delete(Long id, Long userId) {
        SoundRequestRow row = requestMapper.findAny(id).orElseThrow(() -> ApiException.notFound("요청을 찾을 수 없어요."));
        if (!Objects.equals(row.getUserId(), userId)) {
            throw ApiException.forbidden("내가 쓴 요청만 지울 수 있어요.");
        }
        requestMapper.delete(id);
    }

    /** 탈퇴할 때 */
    @Transactional
    public void deleteAllOf(Long userId) {
        requestMapper.deleteAllOfUser(userId);
    }

    private SoundRequestRow findVisible(Long id, Long viewerId) {
        return requestMapper.findVisible(id, viewerId).orElseThrow(() -> ApiException.notFound("요청을 찾을 수 없어요."));
    }

    private List<SoundRequestResponse> toResponses(List<SoundRequestRow> rows, Long viewerId) {
        List<Long> withAnswers = rows.stream().filter(r -> r.getAnswerCount() > 0).map(SoundRequestRow::getId).toList();
        Map<Long, List<Answer>> answers = withAnswers.isEmpty() ? Map.of()
                : requestMapper.findAnswers(withAnswers, viewerId).stream().collect(Collectors.groupingBy(AnswerRow::getRequestId,
                        Collectors.mapping(a -> new Answer(a.getBlockId(), Lang.pick(a.getTitle(), a.getTitleEn()),
                                a.getUploaderId(), a.getUploaderNickname()), Collectors.toList())));
        return rows.stream().map(r -> new SoundRequestResponse(
                r.getId(), r.getText(),
                r.getCategoryId() == null ? null : new RequestCategory(r.getCategoryId(), r.getCategoryCode(),
                        Lang.pick(r.getCategoryName(), r.getCategoryNameEn()), r.getCategoryColor()),
                r.getVotes(), r.isVoted(), viewerId != null && viewerId.equals(r.getUserId()),
                r.getUserId(), r.getAuthorNickname(), r.getAnswerCount(),
                answers.getOrDefault(r.getId(), List.of()),
                r.getCreatedAt() == null ? null : r.getCreatedAt().atOffset(ZoneOffset.UTC))).toList();
    }

    /** 보이지 않는 글자를 빼고, 줄바꿈·여러 칸 띄어쓰기를 한 칸으로 */
    static String clean(String text) {
        if (text == null) {
            return "";
        }
        return INVISIBLE.matcher(text).replaceAll(" ").replaceAll("\\s+", " ").trim();
    }

    /** 같은 요청인지 비교할 때: 띄어쓰기 빼고 소문자로 (DB의 regexp_replace(lower(text), '\s', '')와 같게) */
    static String normalize(String text) {
        return text.toLowerCase().replaceAll("\\s", "");
    }
}
