export type MachineType = 'pachinko' | 'slot';
export type ParkingType = 'free' | 'paid' | 'none';
export type ClosingStatus = '休業' | '閉店';
export type SettingRating = 1 | 2 | 3 | 4 | 5 | 6 | 7;

// レートごとの台数
export interface HallRates {
  // スロット（円/枚）
  slot20?: number;   // 20円
  slot5?: number;    //  5円
  slot2?: number;    //  2円
  slot1?: number;    //  1円
  // パチンコ（円/玉）
  pachinko4?: number;   // 4円
  pachinko2?: number;   // 2円
  pachinko1?: number;   // 1円
  pachinko05?: number;  // 0.5円
}

export interface HallLink {
  label: string;
  url: string;
}

export interface ChainTag {
  id: string;
  name: string;
  color: string;   // hex カラー（例：'#3b82f6'）
}

export interface Hall {
  id: string;
  name: string;
  chain?: string;           // 系列名
  prefecture?: string;      // 都道府県
  address?: string;
  totalMachines?: number;   // 総台数
  slotCount?: number;       // スロット台数
  pachinkoCount?: number;   // パチンコ台数
  rates?: HallRates;        // レートごとの台数
  parking?: ParkingType;    // 駐車場
  anniversaryMonth?: number; // 周年月（1-12）
  anniversaryDay?: number;   // 周年日（1-31）
  links?: HallLink[];       // 各種サイトリンク
  notes?: string;
  hasNo20yen?: boolean;    // 20円スロットなし
  savedMedals?: number;    // 貯メダル（枚数）
  savedBalls?: number;     // 貯玉（個数）
  closingInfo?: ClosingStatus; // 閉店情報
  specialDays?: string;    // 特日（例：5の付く日）
  createdAt: string;
}

export interface Island {
  id: string;
  hallId: string;
  name: string;
  machineType: MachineType;
  doubleSided: boolean;
  machineCount: number; // 片面あたりの台数
  startNumber: number;  // 台番号開始番号
  x: number;            // マップ上のX座標(px)
  y: number;            // マップ上のY座標(px)
}

export interface Machine {
  id: string;
  islandId: string;
  side: 0 | 1;
  pos: number;
  number: string;
  modelName: string;
  machineModelId?: string; // 機種DBへの参照
  shortMemo?: string;
  x?: number;
  y?: number;
  rotation?: number;       // マップ上の回転角（度）。未定義/0 = 回転なし
}

/** 朝の状態（リセ/据置 × 確定/推定）— 日次データ */
export type MorningState = 'reset_fixed' | 'reset_est' | 'keep_fixed' | 'keep_est';

export interface MachineNote {
  machineId: string;
  settingRating?: SettingRating;
  memo: string;
  updatedAt: string;
}

export interface CalendarEntry {
  id: string;
  hallId: string;
  date: string;           // YYYY-MM-DD
  memo: string;
  medalDiff?: number;     // 差枚数（±）
  avgRotation?: number;   // 平均回転率
  queueCount?: number;    // 並び人数
  eventTemplateIds?: string[];  // 選択済みイベントID（複数）
  updatedAt: string;
}

export interface MediaSource {
  id: string;
  name: string;
  createdAt: string;
}

export interface EventTemplate {
  id: string;
  mediaSourceId: string;
  name: string;
  createdAt: string;
}

export interface VisitRecord {
  id: string;
  machineId: string;
  date: string;         // YYYY-MM-DD
  result?: number;      // 収支（正=プラス, 負=マイナス）
  bigBonusCount?: number; // 大当たり/BIG回数
  notes?: string;
  createdAt: string;
}

/** 日付別・台別のデイリー記録 */
export interface DailyMachineData {
  id: string;
  hallId: string;
  machineId: string;
  date: string;              // YYYY-MM-DD
  settingRating?: SettingRating;
  confirmedSetting?: SettingRating;
  medalDiff?: number;        // 差枚数（±）
  rotationRate?: number;     // 回転率
  memo?: string;
  machineStatus?: 'new' | 'moved';
  morningState?: MorningState; // 朝の状態（リセ/据置 × 確定/推定）
  updatedAt: string;
}

/** 初回アクセス時に雛型から作るスナップショット（以降は雛型変更の影響を受けない） */
export interface DailySnapshot {
  hallId: string;
  date: string;
  islands: Island[];
  machines: Machine[];
  createdAt: string;
}

export interface Maker {
  id: string;
  name: string;
  createdAt: string;
}

export interface MachineModel {
  id: string;
  name: string;
  machineType: MachineType;
  makerId?: string;
  notes?: string;
  createdAt: string;
}
