package com.asmrblock;

import com.asmrblock.support.IntegrationTest;
import com.asmrblock.support.TestAudio;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 블록 찜하기 (V25, 내 블록함에 들어오면 저절로 빠짐) + 비슷한 소리 */
class WishApiTest extends IntegrationTest {

    private long userIdOf(String token) throws Exception {
        return ((Number) JsonPath.read(json(getWithToken("/api/v1/users/me", token)), "$.data.id")).longValue();
    }

    private List<Integer> wishIds(String token) throws Exception {
        return JsonPath.read(json(getWithToken("/api/v1/me/wishlist", token).andExpect(status().isOk())), "$.data[*].id");
    }

    /** 원하는 소분류·태그·가격으로 올리고 승인 */
    private long approved(String token, long categoryId, Long tagId, int price, int frequency) throws Exception {
        var request = bearer(multipart("/api/v1/blocks")
                .file(new MockMultipartFile("file", "tone.mp3", "audio/mpeg", TestAudio.sineMp3(12, frequency))), token)
                .param("title", "찜 확인 " + frequency)
                .param("categoryId", String.valueOf(categoryId))
                .param("license", "OWN")
                .param("price", String.valueOf(price));
        if (tagId != null) {
            request.param("tagIds", String.valueOf(tagId));
        }
        long id = idOf(mvc.perform(request).andExpect(status().isCreated()));
        patchJson("/api/v1/admin/blocks/" + id + "/status", "{\"status\":\"APPROVED\"}", admin().accessToken())
                .andExpect(status().isOk());
        return id;
    }

    private long leaf(int group, int child) throws Exception {
        return ((Number) JsonPath.read(json(mvc.perform(get("/api/v1/categories"))),
                "$.data[%d].children[%d].id".formatted(group, child))).longValue();
    }

    @Test
    @DisplayName("찜하기·빼기, 블록에 wished 표시, 사면 저절로 빠짐, 이미 가진 블록·없는 블록·로그인 없이는 안 됨")
    void wishlist() throws Exception {
        String creator = newUser().accessToken();
        long paid = approved(creator, leafCategoryId(), null, 20, 730);
        long free = approved(creator, leafCategoryId(), null, 0, 740);
        String viewer = newUser().accessToken();
        long viewerId = userIdOf(viewer);

        mvc.perform(bearer(put("/api/v1/me/wishlist/" + paid), viewer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("찜했어요."));
        mvc.perform(bearer(put("/api/v1/me/wishlist/" + paid), viewer)).andExpect(status().isOk());
        mvc.perform(bearer(put("/api/v1/me/wishlist/" + free), viewer)).andExpect(status().isOk());
        assertThat(wishIds(viewer)).containsExactly((int) free, (int) paid);

        // 상점·상세에 wished (보는 사람만)
        getWithToken("/api/v1/blocks/" + paid, viewer).andExpect(jsonPath("$.data.wished").value(true));
        mvc.perform(get("/api/v1/blocks/" + paid)).andExpect(jsonPath("$.data.wished").value(false));
        String shop = json(getWithToken("/api/v1/blocks?uploaderId=" + userIdOf(creator), viewer));
        assertThat((List<Boolean>) JsonPath.read(shop, "$.data.content[?(@.id==%d)].wished".formatted(paid))).containsExactly(true);

        // 무료 블록을 담으면 찜에서 빠짐
        collect(viewer, free);
        assertThat(wishIds(viewer)).containsExactly((int) paid);
        mvc.perform(bearer(put("/api/v1/me/wishlist/" + free), viewer))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error.message").value("이미 내 블록함에 있는 블록이에요."));

        // 유료 블록을 사면 찜에서 빠짐
        postJson("/api/v1/admin/coins/grant", "{\"userId\":%d,\"amount\":20,\"note\":\"찜 확인\"}".formatted(viewerId),
                admin().accessToken()).andExpect(status().isOk());
        postJson("/api/v1/blocks/" + paid + "/purchase", "", viewer).andExpect(status().isOk());
        assertThat(wishIds(viewer)).isEmpty();

        // 빼기
        long other = approved(creator, leafCategoryId(), null, 15, 750);
        mvc.perform(bearer(put("/api/v1/me/wishlist/" + other), viewer)).andExpect(status().isOk());
        mvc.perform(bearer(delete("/api/v1/me/wishlist/" + other), viewer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("찜을 뺐어요."));
        assertThat(wishIds(viewer)).isEmpty();

        mvc.perform(bearer(put("/api/v1/me/wishlist/999999999"), viewer)).andExpect(status().isNotFound());
        mvc.perform(put("/api/v1/me/wishlist/" + other)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/me/wishlist")).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("크리에이터가 상점에서 내리거나 내가 숨긴 크리에이터면 찜 목록에서 안 보임")
    void wishlistHidesUnlisted() throws Exception {
        String creator = newUser().accessToken();
        long creatorId = userIdOf(creator);
        long a = approved(creator, leafCategoryId(), null, 10, 760);
        long b = approved(creator, leafCategoryId(), null, 10, 770);
        String viewer = newUser().accessToken();
        mvc.perform(bearer(put("/api/v1/me/wishlist/" + a), viewer)).andExpect(status().isOk());
        mvc.perform(bearer(put("/api/v1/me/wishlist/" + b), viewer)).andExpect(status().isOk());

        patchJson("/api/v1/me/uploads/" + a, "{\"listed\":false}", creator).andExpect(status().isOk());
        assertThat(wishIds(viewer)).containsExactly((int) b);
        mvc.perform(bearer(put("/api/v1/me/wishlist/" + a), viewer)).andExpect(status().isNotFound());

        mvc.perform(bearer(put("/api/v1/me/hidden-creators/" + creatorId), viewer)).andExpect(status().isOk());
        assertThat(wishIds(viewer)).isEmpty();
    }

    @Test
    @DisplayName("비슷한 소리: 같은 소분류 > 같은 묶음 > 겹치는 태그, 자기 자신·상관없는 블록은 빼고, 로그인 없이도")
    void similar() throws Exception {
        String creator = newUser().accessToken();
        List<Integer> tags = JsonPath.read(json(mvc.perform(get("/api/v1/tags"))), "$.data[*].id");
        long tagX = tags.get(tags.size() - 1);
        long tagY = tags.get(tags.size() - 2);
        long source = approved(creator, leaf(5, 0), tagX, 0, 780);
        long sameLeaf = approved(creator, leaf(5, 0), null, 0, 790);
        long sameGroup = approved(creator, leaf(5, 1), null, 0, 800);
        long sharedTag = approved(creator, leaf(6, 0), tagX, 0, 810);
        long unrelated = approved(creator, leaf(6, 0), tagY, 0, 820);

        String body = json(mvc.perform(get("/api/v1/blocks/" + source + "/similar?size=24")).andExpect(status().isOk()));
        List<Integer> ids = JsonPath.read(body, "$.data[*].id");
        assertThat(ids).contains((int) sameLeaf, (int) sameGroup, (int) sharedTag)
                .doesNotContain((int) source, (int) unrelated);
        assertThat(ids.indexOf((int) sameLeaf)).isLessThan(ids.indexOf((int) sameGroup));

        // 숨긴 크리에이터의 블록은 빠짐
        String viewer = newUser().accessToken();
        mvc.perform(bearer(put("/api/v1/me/hidden-creators/" + userIdOf(creator)), viewer)).andExpect(status().isOk());
        assertThat((List<Integer>) JsonPath.read(json(getWithToken("/api/v1/blocks/" + source + "/similar?size=24", viewer)),
                "$.data[*].id")).doesNotContain((int) sameLeaf, (int) sameGroup, (int) sharedTag);

        mvc.perform(get("/api/v1/blocks/999999999/similar")).andExpect(status().isNotFound());
    }
}
