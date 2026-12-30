-- 우리 아이 프로필: 지금 쓰는 제품, 사진을 계정에 저장 (다른 기기에서도 보이게)
alter table profiles add column if not exists using_products text[] default '{}';
alter table profiles add column if not exists photo text;
