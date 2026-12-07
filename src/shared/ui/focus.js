/**
 * 화면이 바뀐 뒤 그 화면의 제목(h1)으로 초점을 옮깁니다. 화면 낭독기가 새 화면의 제목부터 읽게 됩니다.
 * 제목은 원래 초점을 받지 못하는 요소라 tabindex="-1"을 붙입니다(Tab 순서에는 넣지 않고, 코드로만 초점을 줄 수 있음).
 * preventScroll: 초점을 옮기면서 화면이 제목 쪽으로 튀지 않게 합니다.
 * @param {ParentNode} root 제목을 찾을 범위
 * @returns {boolean} 제목이 있어 초점을 옮겼는지
 */
export function focusHeading(root) {
  const heading = root.querySelector("h1");
  if (!heading) return false;
  heading.setAttribute("tabindex", "-1");
  heading.focus({ preventScroll: true });
  return true;
}
