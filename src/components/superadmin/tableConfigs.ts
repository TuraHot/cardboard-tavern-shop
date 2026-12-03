import { TOURNAMENT_FORMAT_VALUES } from '../../utils/tournaments';

export type TableName =
  | 'tournaments'
  | 'players'
  | 'matches'
  | 'profiles'
  | 'nations'
  | 'bosses'
  | 'match_audit_logs';

export interface ColumnDef {
  key: string;
  label: string;
  type: 'text' | 'number' | 'boolean' | 'datetime' | 'textarea' | 'select';
  options?: string[];
}

export interface TableConfig {
  name: TableName;
  label: string;
  icon: string;
  primaryKey: string;
  defaultSortKey?: string;
  readOnly?: boolean;
  columns: ColumnDef[];
}

export const TABLE_CONFIGS: Record<TableName, TableConfig> = {
  tournaments: {
    name: 'tournaments',
    label: 'การแข่งขัน (Tournaments)',
    icon: '🏆',
    primaryKey: 'id',
    columns: [
      { key: 'id', label: 'ID (UUID)', type: 'text' },
      { key: 'name', label: 'ชื่อการแข่งขัน', type: 'text' },
      {
        key: 'format',
        label: 'รูปแบบ (Format)',
        type: 'select',
        options: [...TOURNAMENT_FORMAT_VALUES],
      },
      {
        key: 'status',
        label: 'สถานะ',
        type: 'select',
        options: ['registering', 'ongoing', 'completed'],
      },
      { key: 'current_round', label: 'รอบปัจจุบัน', type: 'number' },
      { key: 'max_rounds', label: 'รอบสูงสุด', type: 'number' },
      { key: 'round_duration_minutes', label: 'เวลาต่อรอบ (นาที)', type: 'number' },
      { key: 'max_players', label: 'ความจุผู้เล่นสูงสุด', type: 'number' },
      { key: 'entry_fee', label: 'ค่าสมัคร (บาท)', type: 'number' },
      { key: 'store_name', label: 'ชื่อร้าน', type: 'text' },
      { key: 'location', label: 'สถานที่', type: 'text' },
      { key: 'banner_url', label: 'URL รูปแบนเนอร์', type: 'text' },
      { key: 'description', label: 'รายละเอียด / ของรางวัล', type: 'textarea' },
      { key: 'timer_ends_at', label: 'เวลาสิ้นสุด (ISO)', type: 'datetime' },
      {
        key: 'timer_paused_remaining_seconds',
        label: 'วินาทีคงเหลือเมื่อหยุด',
        type: 'number',
      },
    ],
  },
  players: {
    name: 'players',
    label: 'ผู้เล่น (Players)',
    icon: '👥',
    primaryKey: 'id',
    columns: [
      { key: 'id', label: 'ID (UUID)', type: 'text' },
      { key: 'tournament_id', label: 'Tournament ID', type: 'text' },
      { key: 'user_id', label: 'User ID', type: 'text' },
      { key: 'name', label: 'ชื่อผู้เล่น', type: 'text' },
      { key: 'nation', label: 'เนชั่น (Nation)', type: 'text' },
      { key: 'deck_boss', label: 'บอสการ์ด (Deck Boss)', type: 'text' },
      { key: 'lucky_draw_number', label: 'หมายเลขสุ่ม (Lucky #)', type: 'number' },
      {
        key: 'registration_status',
        label: 'สถานะสมัคร',
        type: 'select',
        options: ['approved', 'pending'],
      },
      { key: 'is_dropped', label: 'ดรอปออก (Is Dropped)', type: 'boolean' },
      { key: 'has_received_bye', label: 'เคยได้ BYE หรือไม่', type: 'boolean' },
    ],
  },
  matches: {
    name: 'matches',
    label: 'แมตช์การแข่งขัน (Matches)',
    icon: '⚔️',
    primaryKey: 'id',
    columns: [
      { key: 'id', label: 'ID (UUID)', type: 'text' },
      { key: 'tournament_id', label: 'Tournament ID', type: 'text' },
      { key: 'round_number', label: 'รอบที่ (Round)', type: 'number' },
      { key: 'table_number', label: 'โต๊ะที่ (Table)', type: 'number' },
      { key: 'player1_id', label: 'Player 1 ID', type: 'text' },
      { key: 'player2_id', label: 'Player 2 ID (Null=BYE)', type: 'text' },
      { key: 'winner_id', label: 'Winner ID', type: 'text' },
      { key: 'reported_winner_id', label: 'Reported Winner ID', type: 'text' },
      { key: 'reported_is_double_loss', label: 'Reported Double Loss', type: 'boolean' },
      { key: 'reported_by', label: 'Reported By (User ID)', type: 'text' },
      {
        key: 'confirmation_status',
        label: 'สถานะยืนยันผล',
        type: 'select',
        options: [
          'none',
          'pending_confirmation',
          'confirmed',
          'disputed',
          'auto_confirmed',
        ],
      },
      { key: 'is_bye', label: 'เป็นรอบ BYE', type: 'boolean' },
      { key: 'is_double_loss', label: 'แพ้ทั้งคู่ (Double Loss)', type: 'boolean' },
      {
        key: 'status',
        label: 'สถานะ',
        type: 'select',
        options: ['pending', 'completed'],
      },
    ],
  },
  profiles: {
    name: 'profiles',
    label: 'สมาชิก (Profiles)',
    icon: '🪪',
    primaryKey: 'id',
    columns: [
      { key: 'id', label: 'User ID (UUID)', type: 'text' },
      { key: 'username', label: 'ชื่อผู้เล่น (Username)', type: 'text' },
      { key: 'phone', label: 'เบอร์โทร', type: 'text' },
      { key: 'created_at', label: 'วันที่สร้าง', type: 'datetime' },
      { key: 'updated_at', label: 'อัปเดตล่าสุด', type: 'datetime' },
    ],
  },
  nations: {
    name: 'nations',
    label: 'สังกัดเนชั่น (Nations)',
    icon: '🛡️',
    primaryKey: 'id',
    columns: [
      { key: 'id', label: 'ID (UUID)', type: 'text' },
      { key: 'name_en', label: 'ชื่ออังกฤษ (Name EN)', type: 'text' },
      { key: 'name_th', label: 'ชื่อไทย (Name TH)', type: 'text' },
      { key: 'color_code', label: 'รหัสสี (#HEX)', type: 'text' },
      { key: 'logo_url', label: 'URL โลโก้', type: 'text' },
    ],
  },
  bosses: {
    name: 'bosses',
    label: 'แวนการ์ดหลัก (Bosses)',
    icon: '👑',
    primaryKey: 'id',
    columns: [
      { key: 'id', label: 'ID (UUID)', type: 'text' },
      { key: 'nation_id', label: 'Nation ID', type: 'text' },
      { key: 'name_en', label: 'ชื่ออังกฤษ (Name EN)', type: 'text' },
      { key: 'name_th', label: 'ชื่อไทย (Name TH)', type: 'text' },
      { key: 'image_url', label: 'URL รูปภาพ', type: 'text' },
      { key: 'is_active', label: 'เปิดใช้งาน (Is Active)', type: 'boolean' },
    ],
  },
  match_audit_logs: {
    name: 'match_audit_logs',
    label: 'ประวัติแก้ผล (Audit Logs)',
    icon: '📜',
    primaryKey: 'id',
    defaultSortKey: 'changed_at',
    readOnly: true,
    columns: [
      { key: 'id', label: 'ID (UUID)', type: 'text' },
      { key: 'tournament_id', label: 'Tournament ID', type: 'text' },
      { key: 'match_id', label: 'Match ID', type: 'text' },
      { key: 'round_number', label: 'รอบที่', type: 'number' },
      { key: 'table_number', label: 'โต๊ะที่', type: 'number' },
      { key: 'old_winner_id', label: 'ผู้ชนะเดิม', type: 'text' },
      { key: 'new_winner_id', label: 'ผู้ชนะใหม่', type: 'text' },
      { key: 'old_is_double_loss', label: 'แพ้คู่เดิม', type: 'boolean' },
      { key: 'new_is_double_loss', label: 'แพ้คู่ใหม่', type: 'boolean' },
      { key: 'old_status', label: 'สถานะเดิม', type: 'text' },
      { key: 'new_status', label: 'สถานะใหม่', type: 'text' },
      { key: 'changed_by', label: 'ผู้แก้ไข (User ID)', type: 'text' },
      { key: 'changed_at', label: 'เวลาที่แก้ไข', type: 'datetime' },
    ],
  },
};
