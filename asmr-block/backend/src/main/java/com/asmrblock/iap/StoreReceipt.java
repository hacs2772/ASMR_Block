package com.asmrblock.iap;

/**
 * 스토어에서 확인한 결제 하나.
 * externalId = 결제마다 하나뿐인 번호 ("google:주문번호" · "apple:거래번호", coin_transaction.external_id로 두 번 충전 막음).
 * test = 테스트 결제(구글 라이선스 테스터 · 애플 샌드박스)
 */
record StoreReceipt(String externalId, String productId, boolean test) {
}
