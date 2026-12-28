use serde::{Deserialize, Serialize};

#[derive(Clone, Serialize)]
pub struct Conversation {
    pub id: String,
    pub title: String,
    pub origin: String,
    pub created_at: i64,
    pub updated_at: i64,
    pub pinned: bool,
    pub archived: bool,
    pub demo: bool,
    pub folder: String,
    pub tags: Vec<String>,
    pub patient: String,
    pub segment_count: i64,
}

#[derive(Clone, Serialize)]
pub struct Segment {
    pub id: String,
    pub speaker: String,
    pub text: String,
    pub original_text: String,
    pub original_speaker: String,
    pub start_ms: Option<i64>,
    pub end_ms: Option<i64>,
    pub revision: i64,
    pub marked: bool,
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct SegmentInput {
    #[serde(default)]
    pub speaker: String,
    pub text: String,
    pub start_ms: Option<i64>,
    pub end_ms: Option<i64>,
}

#[derive(Clone, Serialize, Deserialize)]
pub struct Source {
    pub segment_id: String,
    pub revision: i64,
    pub position: usize,
}

#[derive(Serialize)]
pub struct Message {
    pub id: i64,
    pub role: String,
    pub text: String,
    pub sources: Vec<Source>,
    pub model: Option<String>,
}

#[derive(Serialize)]
pub struct Summary {
    pub id: i64,
    pub kind: String,
    pub text: String,
    pub sources: Vec<Source>,
    pub model: Option<String>,
    pub created_at: i64,
}

#[derive(Serialize)]
pub struct Workspace {
    pub pending_followups: i64,
    pub conversation: Conversation,
    pub segments: Vec<Segment>,
    pub notes: String,
    pub messages: Vec<Message>,
    pub summaries: Vec<Summary>,
    pub capture_state: Option<String>,
}

#[derive(Serialize)]
pub struct Status {
    pub cloud: bool,
    pub exists: bool,
    pub unlocked: bool,
    pub demo: bool,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub guest: bool,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub device_key: bool,
}

#[derive(Deserialize)]
#[serde(tag = "op", rename_all = "snake_case", deny_unknown_fields)]
pub enum Command {
    Status,
    Open {
        password: String,
        create: bool,
        email: Option<String>,
    },
    Demo,
    Backup {
        password: String,
    },
    Restore {
        password: String,
        backup: String,
    },
    Lock,
    AudioDrafts,
    RecoverAudioDraft {
        id: String,
        revision: i64,
    },
    DiscardAudioDraft {
        id: String,
        revision: i64,
    },
    List {
        #[serde(default)]
        query: String,
    },
    Get {
        id: String,
    },
    Clients,
    SaveClient {
        client: crate::care::Client,
    },
    Patients,
    PatientHistory {
        patient: String,
    },
    EditFollowup {
        id: String,
        task_id: String,
        text: String,
    },
    SessionCare {
        id: String,
    },
    SetPatient {
        id: String,
        patient: String,
    },
    AddFollowup {
        id: String,
        text: String,
    },
    CheckFollowup {
        id: String,
        task_id: String,
        done: bool,
    },
    SaveTerm {
        heard: String,
        preferred: String,
    },
    DeleteTerm {
        heard: String,
    },
    Create {
        #[serde(default)]
        patient: String,
        title: String,
        origin: String,
        #[serde(default)]
        segments: Vec<SegmentInput>,
    },
    Update {
        id: String,
        title: String,
        pinned: bool,
        archived: bool,
        folder: String,
        tags: Vec<String>,
    },
    Delete {
        id: String,
    },
    AddSegment {
        id: String,
        segment: SegmentInput,
    },
    EditSegment {
        id: String,
        segment_id: String,
        revision: i64,
        speaker: String,
        text: String,
        marked: bool,
    },
    Revisions {
        id: String,
        segment_id: String,
    },
    Notes {
        id: String,
        text: String,
    },
    Comparisons,
    Compare {
        ids: Vec<String>,
        question: String,
        confirmed: bool,
    },
    DeleteComparison {
        id: String,
    },
    Skills,
    SaveSkill {
        skill: crate::skills::SkillInput,
    },
    GetMap {
        id: String,
    },
    SaveMap {
        id: String,
        revision: i64,
        graph: crate::maps::Graph,
    },
    GenerateMap {
        id: String,
    },
    Models,
    Settings,
    SetModels {
        model: String,
        embedding: String,
    },
    Ask {
        id: String,
        request_id: String,
        question: String,
        #[serde(default)]
        skill: Option<String>,
        #[serde(default)]
        segment_id: Option<String>,
    },
    Summarize {
        id: String,
        request_id: String,
        kind: String,
    },
    EditSummary {
        id: String,
        summary_id: i64,
        text: String,
    },
    Cancel {
        request_id: String,
    },
    BeginPairing,
    Pair {
        extension_id: String,
    },
    RevokePairing,
}
