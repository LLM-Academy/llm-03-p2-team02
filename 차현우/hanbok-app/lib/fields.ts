/** 가게가 받는 치수 하나. how는 재는 법이다. 가게마다 고른 목록이 그 가게의 양식이 된다. */
export type Field = { key: string; ko: string; en: string; how_ko: string; how_en: string; back_ko?: string };

// 시연용 예시입니다. 실제 재는 부위와 방법은 참여 상인이 정합니다.
export const CATALOG: Field[] = [
  { key: "height", ko: "키", en: "Height", how_ko: "신발을 벗고 벽에 등을 대고 서서 바닥부터 머리끝까지 잽니다.", how_en: "Stand with your back to a wall, without shoes. Measure from the floor to the top of your head." },
  { key: "chest", ko: "가슴둘레", en: "Chest", how_ko: "가슴에서 가장 넓은 곳을 줄자로 한 바퀴 잽니다. 줄자를 조이지 않습니다.", how_en: "Wrap the tape around the fullest part of your chest. Keep the tape level and do not pull it tight." },
  { key: "arm", ko: "팔 길이", en: "Arm length", how_ko: "팔을 옆으로 내리고 어깨 끝부터 손목뼈까지 잽니다.", how_en: "Let your arm hang down. Measure from the edge of your shoulder to your wrist bone." },
  { key: "waist", ko: "허리둘레", en: "Waist", how_ko: "허리에서 가장 가는 곳을 줄자로 한 바퀴 잽니다.", how_en: "Wrap the tape around the narrowest part of your waist." },
  { key: "shoulder", ko: "어깨너비", en: "Shoulder width", how_ko: "등 쪽에서 한쪽 어깨 끝부터 다른 쪽 어깨 끝까지 잽니다.", how_en: "Ask someone to measure across your back, from one shoulder edge to the other." },
  { key: "skirt", ko: "치마 길이", en: "Skirt length", how_ko: "가슴 윗선부터 치마가 끝나기 바라는 곳까지 잽니다.", how_en: "Measure from the top of your chest down to where you want the skirt to end." },
];
export const formOf = (keys: string[]) => CATALOG.filter((f) => keys.includes(f.key));
export const DEFAULT_FORM = formOf(["height", "chest", "arm"]);
