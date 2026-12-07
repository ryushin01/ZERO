/**
 * 화면이 바뀐 뒤 그 화면의 제목(h1)으로 초점을 옮깁니다. 화면 낭독기가 새 화면의 제목부터 읽게 됩니다.
 * (한 페이지 앱은 주소가 바뀌어도 문서를 새로 받지 않아, 알려 주지 않으면 낭독기 사용자는 화면이 바뀐 줄 모릅니다)
 * @param {ParentNode} root 제목을 찾을 범위
 * @returns {boolean} 제목이 있어 초점을 옮겼는지
 */
export function focusHeading(root) {
  const heading = root.querySelector("h1");
  // 제목이 없는 화면이면 부른 쪽이 다른 곳(본문 등)으로 초점을 옮기도록 false를 돌려줍니다.
  if (!heading) return false;
  // 제목은 원래 초점을 받지 못합니다. tabindex="-1"은 Tab 순서에는 넣지 않고 코드로만 초점을 줄 수 있게 합니다.
  heading.setAttribute("tabindex", "-1");
  // preventScroll: 초점을 옮기면서 화면이 제목 쪽으로 튀지 않게 합니다.
  heading.focus({ preventScroll: true });
  return true;
}
