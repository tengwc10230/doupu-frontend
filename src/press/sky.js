/* 圖版還沒畫好時先墊的底：天色和咖啡園的大致顏色，畫好就被蓋住。和圖版一樣由烘焙度決定 */
const TONES = {
  light: '#8fb3ab, #e2b98d 45%, #b3b77a 58%, #c3b45f',
  medium: '#d5561f, #e0983f 45%, #a9a566 58%, #c0aa4d',
  dark: '#23484c, #5f5147 45%, #5d7156 58%, #857f45',
}
export const skyOf = ({ roast }) => `linear-gradient(${TONES[roast] ?? TONES.light})`
