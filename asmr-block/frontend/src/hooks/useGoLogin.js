import { useLocation, useNavigate } from 'react-router-dom';

/** 로그인이 필요한 것을 눌렀을 때: 로그인 화면으로 갔다가, 로그인하면 보던 화면으로 돌아옴 */
export default function useGoLogin() {
  const navigate = useNavigate();
  const { pathname, search, hash } = useLocation();
  return () => navigate('/login', { state: { from: pathname + search + hash } });
}
