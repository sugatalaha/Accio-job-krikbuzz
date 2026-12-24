export type User = { id: string; name: string; email: string; role: "fan" | "admin" };
export type Match = { id: string; title: string; team_a: string; team_b: string; status: string; runs: number; wickets: number; legal_balls: number; innings: number; overs?: string };
export type Ball = { id?: number; match_id?: string; seq: number; innings: number; over_num: number; ball_num: number; batter: string; bowler: string; runs: number; extras?: number; wicket: boolean; commentary?: string | null };
export type ChatMessage = { id: number; user_id?: string; text: string; created_at?: string; name?: string };
export type SocketEvent =
  | ({ type: "ball" } & Ball)
  | { type: "commentary"; seq: number; commentary: string }
  | { type: "chat"; message: ChatMessage };
export type LeaderboardEntry = { name: string; points: number; predictions: number };
