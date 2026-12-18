// Supabase 연결 값. 비워두면 체험 모드(이 기기에만 저장)입니다. secret 키는 넣지 마세요.
const SB_URL = "https://jkwbzegaanmxecigfhky.supabase.co";  // 스케줄러와 같은 프로젝트
const SB_KEY = "sb_publishable_mjLozLfymRcWz3pjIWwOkg_xOs-BzqK";
// Supabase는 이메일 형식이 필요해 아이디 뒤에 자동으로 붙입니다(메일은 보내지 않음).
const ID_DOMAIN = "id.jwlogis.local";
const CLIENTS = {
  "CJ Freshway": { areas: ["이천","수원","동탄"], tons: ["1톤","2.5톤","3.5톤","5톤"] },
  "삼성웰스토리": { areas: ["평택센터"], tons: ["1톤","1.5톤 롱바디","2.5톤","3.5톤"] }
};
const TONS = ["1톤","1.5톤 롱바디","2.5톤","3.5톤","5톤"];
const AREAS = ["이천","수원","동탄","평택센터"];
