export type Origin = 'manual' | 'empty' | 'import' | 'meet'
export type Status = { cloud?: boolean; exists: boolean; unlocked: boolean; demo: boolean; guest?: boolean; device_key?: boolean }
export type Conversation = {
  id: string; title: string; origin: Origin; created_at: number; updated_at: number
  pinned: boolean; archived: boolean; demo: boolean; folder: string; tags: string[]; segment_count: number; patient: string
}
export type SegmentInput = { speaker?: string; text: string; start_ms?: number | null; end_ms?: number | null }
export type Segment = SegmentInput & {
  id: string; speaker: string; original_text: string; original_speaker: string
  revision: number; marked: boolean
}
export type Source = { segment_id: string; revision: number; position: number }
export type Message = { id: number; role: 'user' | 'assistant'; text: string; sources: Source[]; model?: string }
export type Summary = { id: number; kind: string; text: string; sources: Source[]; model?: string; created_at: number }
export type Revision = { version: number; speaker: string; text: string; created_at: number }
export type Workspace = {
  pending_followups: number
  conversation: Conversation; segments: Segment[]; notes: string; messages: Message[]
  summaries: Summary[]; capture_state?: 'active' | 'paused' | 'finished' | 'gap'
}
export type Settings = { model: string; embedding: string; paired: boolean; capture_ready: boolean }
export type Tab = 'assistant' | 'transcript' | 'summary' | 'timeline' | 'notes' | 'map' | 'closing'
export type Skill = {
  id: string; name: string; description: string; version: string; instructions: string
  enabled: boolean; native: boolean; action: 'assistant' | 'summary' | 'map'
}
