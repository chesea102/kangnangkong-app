-- 앱(anon·로그인 사용자)이 표에 접근할 수 있게 권한 주기
-- 보안 규칙(RLS)은 01_schema.sql에 있어서, 권한을 줘도 본인 데이터만 쓸 수 있어요.
grant usage on schema public to anon, authenticated;
grant select on ingredients, products, product_ingredients, product_prices, reviews to anon, authenticated;
grant select, insert, update on profiles to authenticated;
grant insert, delete on reviews to authenticated;
grant select, insert on product_requests to authenticated;
grant usage, select on all sequences in schema public to authenticated;
