import uuid
from datetime import datetime, date, timezone
from sqlalchemy import BigInteger, Integer, String, Text, Boolean, DateTime, Date, ForeignKey, func, JSON, UniqueConstraint, Float, Index, LargeBinary
from sqlalchemy.sql import expression as sql_expr
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .database import Base


def _uuid() -> str:
    return str(uuid.uuid4())


class TeacherRole(Base):
    """Professional role (Lehrer/SPF/…) — separate from Teacher.role, which is
    the account's auth level (teacher/admin). counts_as_teacher lets future
    logic (headcounts, reports) distinguish core teaching staff from support
    roles without hardcoding role names."""
    __tablename__ = "teacher_roles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(30), unique=True, nullable=False)
    counts_as_teacher: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class Teacher(Base):
    __tablename__ = "teachers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    last_name: Mapped[str] = mapped_column(String(100), nullable=False)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    # Generated login username (e.g. "m.mueller42"). Null for teachers created
    # before credential generation — they log in by "Vorname Nachname" instead.
    username: Mapped[str | None] = mapped_column(String(100), unique=True, nullable=True, index=True)
    password_hash: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Seed for generate_password(): lets us re-display a generated plaintext later
    # (CSV export). Null when the password was set manually, not generated.
    password_seed: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # Encrypted-at-rest plaintext of a generated password, for re-display without
    # a recoverable seed. Null for manually-set (private) passwords. See pw_crypto.
    password_enc: Mapped[str | None] = mapped_column(Text, nullable=True)

    # --- Zwei-Faktor (TOTP) ------------------------------------------------
    # `totp_secret` steht ab dem Start der Einrichtung, `totp_confirmed` erst,
    # wenn ein echter Code geprueft wurde — eine abgebrochene Einrichtung kann
    # also niemanden aussperren. `totp_last_counter` ist der zuletzt
    # angenommene 30-Sekunden-Schritt und macht einen abgefangenen Code
    # innerhalb seines eigenen Fensters unbrauchbar. Siehe api/totp.py.
    totp_secret: Mapped[str | None] = mapped_column(String(64), nullable=True)
    totp_confirmed: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=sql_expr.false())
    totp_last_counter: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    # JSON-Liste bcrypt-gehashter Wiederherstellungscodes.
    recovery_codes: Mapped[str] = mapped_column(Text, nullable=False, default="[]", server_default="[]")
    role: Mapped[str] = mapped_column(String(20), default="teacher")
    # Import-only metadata (school's own staff number, contact email)
    nummer: Mapped[int | None] = mapped_column(Integer, nullable=True)
    email: Mapped[str | None] = mapped_column(String(200), nullable=True)
    teacher_role_id: Mapped[int | None] = mapped_column(ForeignKey("teacher_roles.id", ondelete="SET NULL"), nullable=True)
    # Set => this teacher is Klassenlehrer of that class. Two teachers can
    # share a klasse_id to form a Klassenleitungsteam (e.g. one Lehrer + one SPF).
    klasse_id: Mapped[int | None] = mapped_column(ForeignKey("classes.id", ondelete="SET NULL"), nullable=True)
    # Manual adjustment to total Wochenstunden (+/-), e.g. Abminderung for a
    # school function, or reduced hours for a part-time contract.
    korrektur: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    notiz: Mapped[str | None] = mapped_column(String(300), nullable=True)
    # Stunden nach Arbeitsvertrag (AvSt) — contracted weekly hours; null = not set.
    av_stunden: Mapped[int | None] = mapped_column(Integer, nullable=True)

    transactions: Mapped[list["Transaction"]] = relationship(back_populates="teacher")
    teacher_role: Mapped["TeacherRole | None"] = relationship()
    klasse: Mapped["Class | None"] = relationship(foreign_keys=[klasse_id])
    assignments: Mapped[list["TeacherAssignment"]] = relationship(
        back_populates="teacher", cascade="all, delete-orphan"
    )


class Class(Base):
    __tablename__ = "classes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(10), unique=True, nullable=False)
    display_name: Mapped[str] = mapped_column(String(100), nullable=False)
    class_name: Mapped[str | None] = mapped_column(String(100), nullable=True)  # e.g. "Otter"
    symbol_emoji: Mapped[str | None] = mapped_column(String(10), nullable=True)
    symbol_image: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Stable Abschlussklasse identity (e.g. "AK2029a"), derived from `code` at the
    # school year's Stichtag (1. August). Lets a class keep its identity across the
    # yearly grade bump ("7a" -> "8a") for import matching. See api/schoolyear.py.
    ak_code: Mapped[str | None] = mapped_column(String(20), unique=True, nullable=True)
    # When true, this class's Klassensprecher may edit the limited Klassenverwaltung
    # subset (Klassendienste + zusätzliche Sitzpläne). Toggled by the Klassenlehrer.
    ksprecher_can_edit: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    # Role types (Klassensprecher, ...) this class uses, curated by the Klassenlehrer.
    # NULL = never curated -> the defaults from api/routers/roles.py apply.
    role_types: Mapped[list | None] = mapped_column(JSON, nullable=True)

    transactions: Mapped[list["Transaction"]] = relationship(back_populates="class_")


class Transaction(Base):
    __tablename__ = "transactions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    ts: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    teacher_id: Mapped[int] = mapped_column(ForeignKey("teachers.id", onupdate="CASCADE", ondelete="RESTRICT"))
    class_id: Mapped[int] = mapped_column(ForeignKey("classes.id", onupdate="CASCADE", ondelete="RESTRICT"))
    points: Mapped[int] = mapped_column(Integer, nullable=False)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    teacher: Mapped["Teacher"] = relationship(back_populates="transactions")
    class_: Mapped["Class"] = relationship(back_populates="transactions")


# ---------------------------------------------------------------------------
# Quiz
# ---------------------------------------------------------------------------

class Quiz(Base):
    __tablename__ = "quizzes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    max_points: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    time_limit_default: Mapped[int] = mapped_column(Integer, nullable=False, default=20)
    preview_time_default: Mapped[int] = mapped_column(Integer, nullable=False, server_default="3")
    randomize_answers: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    # path under data/quizzes/{id}/ where gfx assets live
    asset_path: Mapped[str | None] = mapped_column(Text, nullable=True)
    # "classic" | "tue" | "test" | "assignment" | "competition" | "custom"
    quiz_type: Mapped[str] = mapped_column(String(30), nullable=False, server_default="classic")
    tags: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    # target grade levels: e.g. [5,6,7] (null/empty = all grades)
    grades: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    # Wissenswand (quiz_type "wissenswand", api/wissenswand.py): {"minuspunkte": bool}
    wand: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # Student author (shared student pool). NULL = teacher-authored content,
    # which students never see; non-NULL = created by a student and visible to
    # all students. Quizzes have no teacher `created_by` (all teachers share them).
    created_by_student: Mapped[int | None] = mapped_column(
        ForeignKey("students.id", ondelete="SET NULL"), nullable=True
    )

    questions: Mapped[list["QuizQuestion"]] = relationship(
        back_populates="quiz", order_by="QuizQuestion.order", cascade="all, delete-orphan"
    )
    sessions: Mapped[list["QuizSession"]] = relationship(back_populates="quiz")


class QuizQuestion(Base):
    __tablename__ = "quiz_questions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    quiz_id: Mapped[int] = mapped_column(ForeignKey("quizzes.id", ondelete="CASCADE"), nullable=False)
    order: Mapped[int] = mapped_column(Integer, nullable=False)
    # single | multi | survey | true_false | sort | umrechnung | timeline
    type: Mapped[str] = mapped_column(String(20), nullable=False)
    question_text: Mapped[str] = mapped_column(Text, nullable=False)
    image_path: Mapped[str | None] = mapped_column(Text, nullable=True)
    time_limit: Mapped[int | None] = mapped_column(Integer, nullable=True)
    preview_time: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # type "timeline": the TimelineGameSpec (see api/timeline_engine.py) —
    # holds the solution values, so it is never sent to students raw.
    content: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # Werkzeug zur Frage: {"tool", "config"} wie an einer TaskCrawler-Aufgabe
    # (Werte: exitgame_katalog.WERKZEUGE). Schüler öffnen es beim Antworten.
    sim: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # Szene statt Bild (api/szene.py): Skizze oder Graph aus den Sim-Bausteinen
    szene: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # Feld auf der Wissenswand: {"kategorie", "wert", "joker"?} (api/wissenswand.py)
    wand: Mapped[dict | None] = mapped_column(JSON, nullable=True)

    quiz: Mapped["Quiz"] = relationship(back_populates="questions")
    answers: Mapped[list["QuizAnswer"]] = relationship(
        back_populates="question", order_by="QuizAnswer.order", cascade="all, delete-orphan"
    )
    responses: Mapped[list["QuizResponse"]] = relationship(back_populates="question")


class QuizAnswer(Base):
    __tablename__ = "quiz_answers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    question_id: Mapped[int] = mapped_column(ForeignKey("quiz_questions.id", ondelete="CASCADE"), nullable=False)
    order: Mapped[int] = mapped_column(Integer, nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    correct: Mapped[bool | None] = mapped_column(Boolean, nullable=True)  # null for survey
    # Klickziel in der Szene der Frage (id eines Teils) — dann wird per Klick geantwortet
    ziel: Mapped[str | None] = mapped_column(String(60), nullable=True)

    question: Mapped["QuizQuestion"] = relationship(back_populates="answers")


class QuizSession(Base):
    """A quiz run, scoped to exactly one of class_id (a Klasse) or group_id
    (a Kurs/WPF). Kurse and Wahlpflicht groups are klassenuebergreifend, so a
    group session's points are split per participating Klasse — see
    points_by_class and api/scoping.py."""
    __tablename__ = "quiz_sessions"
    __table_args__ = (
        # A class can only earn points from a given quiz once
        UniqueConstraint("quiz_id", "class_id", name="uq_quiz_class"),
        # ... and so can a Kurs/WPF group. Both constraints coexist because the
        # unused column is NULL, and NULLs never collide in Postgres.
        UniqueConstraint("quiz_id", "group_id", name="uq_quiz_group"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    quiz_id: Mapped[int] = mapped_column(ForeignKey("quizzes.id", ondelete="RESTRICT"), nullable=False)
    class_id: Mapped[int | None] = mapped_column(ForeignKey("classes.id", ondelete="RESTRICT"), nullable=True)
    group_id: Mapped[int | None] = mapped_column(ForeignKey("student_groups.id", ondelete="RESTRICT"), nullable=True)
    teacher_id: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="RESTRICT"), nullable=False)
    join_code: Mapped[str] = mapped_column(String(8), unique=True, nullable=False)
    # waiting | active | finished
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="waiting")
    current_question_idx: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # Als einziges Sitzungsmodell hatte Caputh kein Anlagedatum — die
    # Schuljahresbereinigung (api/retention.py) braucht eins. Altbestaende
    # bleiben NULL und werden ueber started_at/finished_at datiert.
    created_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # Total handed out, summed over all participating classes. Kept as the one
    # number every existing reader (session list, host screen) already shows.
    points_awarded: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # {"<class_id>": points} — the per-Klasse breakdown behind points_awarded.
    # Set for every scored session, so a single-class run has one entry.
    points_by_class: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    team_mode: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    # Geschlossen: niemand Neues tritt bei, wer schon drin ist, kommt wieder rein.
    closed: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false(), default=False)
    # Auto-Modus: der Server schaltet Auflösung, Ranking und naechste Frage selbst weiter.
    auto_mode: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false(), default=False)
    # Wissenswand: {"gespielt": [question_id, ...]} — welche Felder schon dran waren
    wand: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # Mitspielende Lehrkraft im Ranking zeigen (nie in den Klassenpunkten)
    teacher_in_ranking: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false(), default=False)
    # QR/join-link guests may join this session (teacher opt-in)
    allow_guests: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    # Zaehler fuer »Gastzugang neu starten«. Jedes Gast-Token merkt sich den
    # Stand bei seiner Ausgabe; erhoeht die Lehrkraft ihn, sind alle aelteren
    # Token verbraucht — so kommt die naechste Klasse an denselben gedruckten
    # QR, ohne dass die vorige noch drinsitzt.
    #
    # Bewusst ein Zaehler und kein Zeitstempel: `iat` im JWT ist auf ganze
    # Sekunden gerundet, ein Zeitvergleich koennte einen Neustart und einen
    # Beitritt in derselben Sekunde nicht auseinanderhalten.
    guest_epoch: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0", default=0)
    # Wann das Gastfenster zuletzt gestartet wurde — »Gaeste erlauben« an oder
    # neu starten. Danach schliesst es von selbst (siehe
    # api.auth.guest_minutes_left); NULL heisst Altbestand und gilt als zu.
    guests_opened_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, default=lambda: datetime.now(timezone.utc)
    )

    quiz: Mapped["Quiz"] = relationship(back_populates="sessions")
    class_: Mapped["Class | None"] = relationship()
    group: Mapped["StudentGroup | None"] = relationship()
    teacher: Mapped["Teacher"] = relationship()
    participants: Mapped[list["QuizParticipant"]] = relationship(
        back_populates="session", cascade="all, delete-orphan"
    )
    responses: Mapped[list["QuizResponse"]] = relationship(back_populates="session")


class QuizParticipant(Base):
    __tablename__ = "quiz_participants"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("quiz_sessions.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    avatar: Mapped[str] = mapped_column(String(50), nullable=False, default="cat")
    # Gast-Token-Id (uuid) fuer Teilnehmer ohne Konto. Ohne sie wurden Gaeste
    # allein am Namen erkannt — zwei "Max" landeten auf demselben Teilnehmer
    # und teilten sich Punkte und Antworten.
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True, index=True)
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    team_id: Mapped[int | None] = mapped_column(ForeignKey("quiz_teams.id", ondelete="SET NULL"), nullable=True)
    # Angemeldete Schueler werden mitgeschrieben, damit ihre Klasse feststeht.
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="SET NULL"), nullable=True)
    # Eine Lehrkraft, die selbst mitspielt: an ihr erkannt, aber nie in Rangliste,
    # Lobby oder Klassenpunkten.
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    # Die Klasse, der die Punkte dieses Teilnehmers zugute kommen. Bei einer
    # Klassensitzung immer die der Sitzung; bei Kurs/WPF die eigene Klasse des
    # angemeldeten Schuelers bzw. die vom Gast beim Beitritt gewaehlte.
    class_id: Mapped[int | None] = mapped_column(ForeignKey("classes.id", ondelete="SET NULL"), nullable=True)

    session: Mapped["QuizSession"] = relationship(back_populates="participants")
    responses: Mapped[list["QuizResponse"]] = relationship(back_populates="participant")
    # Ohne diese Beziehung fiel die Rangliste auf "Team 3" zurueck, statt den
    # bei der Anlage eingegebenen Namen ("Jungen", "Maedchen") zu zeigen.
    team: Mapped["QuizTeam | None"] = relationship()


class QuizResponse(Base):
    __tablename__ = "quiz_responses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("quiz_sessions.id", ondelete="CASCADE"), nullable=False)
    participant_id: Mapped[int] = mapped_column(ForeignKey("quiz_participants.id", ondelete="CASCADE"), nullable=False)
    question_id: Mapped[int] = mapped_column(ForeignKey("quiz_questions.id", ondelete="CASCADE"), nullable=False)
    # JSON list of answer IDs chosen
    chosen_answer_ids: Mapped[list] = mapped_column(JSON, nullable=False)
    is_correct: Mapped[bool | None] = mapped_column(Boolean, nullable=True)  # null for survey
    answered_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    session: Mapped["QuizSession"] = relationship(back_populates="responses")
    participant: Mapped["QuizParticipant"] = relationship(back_populates="responses")
    question: Mapped["QuizQuestion"] = relationship(back_populates="responses")


# ---------------------------------------------------------------------------
# Häuser
# ---------------------------------------------------------------------------

class Haus(Base):
    __tablename__ = "haeuser"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    color: Mapped[str] = mapped_column(String(20), nullable=False, server_default="#6366f1")
    logo_path: Mapped[str | None] = mapped_column(Text, nullable=True)

    members: Mapped[list["HausMember"]] = relationship(back_populates="haus", cascade="all, delete-orphan")


class HausMember(Base):
    __tablename__ = "haus_members"
    __table_args__ = (UniqueConstraint("haus_id", "class_id", name="uq_haus_class"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    haus_id: Mapped[int] = mapped_column(ForeignKey("haeuser.id", ondelete="CASCADE"), nullable=False)
    class_id: Mapped[int] = mapped_column(ForeignKey("classes.id", ondelete="CASCADE"), nullable=False)

    haus: Mapped["Haus"] = relationship(back_populates="members")
    class_: Mapped["Class"] = relationship()


# ---------------------------------------------------------------------------
# Wettkämpfe
# ---------------------------------------------------------------------------

class Wettkampf(Base):
    __tablename__ = "wettkampf"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    # "knockout" | "round_robin"
    type: Mapped[str] = mapped_column(String(30), nullable=False)
    # "draft" | "active" | "finished"
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="draft")
    max_points: Mapped[float] = mapped_column(Integer, nullable=False, default=10)
    trostpreis_points: Mapped[float] = mapped_column(Integer, nullable=False, default=1)
    # scoring system: "soccer" (3-1-0), "classic" (2-1-0), "tennis" (1-0), "custom"
    scoring_system: Mapped[str] = mapped_column(String(20), nullable=False, server_default="soccer")
    win_points: Mapped[float] = mapped_column(Integer, nullable=False, server_default="3")
    draw_points: Mapped[float] = mapped_column(Integer, nullable=False, server_default="1")
    loss_points: Mapped[float] = mapped_column(Integer, nullable=False, server_default="0")
    # "overall" | "per_group" | "both" | "gender" | "overall+gender" | "per_group+gender" | "per_group_merged" | "per_group_merged+gender"
    ranking_mode: Mapped[str] = mapped_column(String(50), nullable=False, server_default="overall")
    # number of rewarded places (1=only winner, 3=podium, etc.); None = use stages system
    rewarded_places: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # chosen Wertungen, each with its own Punktestaffelung:
    # [{"art": "gesamt", "punkte": [100, 60, 20], "trost": 5}, ...]; None = legacy ranking_mode
    wertungen: Mapped[list | None] = mapped_column(JSON, nullable=True)
    # what /finish awarded ({"awarded": [...], "class_awarded": [...]}) — /results shows exactly this
    result: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    stages: Mapped[list["WettkampfStage"]] = relationship(
        back_populates="wettkampf", order_by="WettkampfStage.order", cascade="all, delete-orphan"
    )
    participants: Mapped[list["WettkampfTeilnehmer"]] = relationship(
        back_populates="wettkampf", order_by="WettkampfTeilnehmer.seed", cascade="all, delete-orphan"
    )
    matches: Mapped[list["WettkampfMatch"]] = relationship(
        back_populates="wettkampf",
        order_by="WettkampfMatch.round_number",
        cascade="all, delete-orphan",
    )


class WettkampfStage(Base):
    """One scoring tier (e.g. Viertelfinale, Halbfinale, Finale, Sieger)."""
    __tablename__ = "wettkampf_stage"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    wettkampf_id: Mapped[int] = mapped_column(ForeignKey("wettkampf.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    order: Mapped[int] = mapped_column(Integer, nullable=False)   # higher = later / more prestigious
    points: Mapped[float] = mapped_column(Integer, nullable=False)  # total points for reaching this stage

    wettkampf: Mapped["Wettkampf"] = relationship(back_populates="stages")


class WettkampfTeilnehmer(Base):
    """A participant (person or team) in a Wettkampf."""
    __tablename__ = "wettkampf_teilnehmer"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    wettkampf_id: Mapped[int] = mapped_column(ForeignKey("wettkampf.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    seed: Mapped[int | None] = mapped_column(Integer, nullable=True)
    group: Mapped[str | None] = mapped_column(String(100), nullable=True)
    # "m" | "f" | None
    gender: Mapped[str | None] = mapped_column(String(1), nullable=True)
    # optional link to a class for point awarding
    class_id: Mapped[int | None] = mapped_column(ForeignKey("classes.id", ondelete="SET NULL"), nullable=True)

    wettkampf: Mapped["Wettkampf"] = relationship(back_populates="participants")
    class_: Mapped["Class | None"] = relationship()


class WettkampfMatch(Base):
    """A single match / pairing inside a Wettkampf."""
    __tablename__ = "wettkampf_match"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    wettkampf_id: Mapped[int] = mapped_column(ForeignKey("wettkampf.id", ondelete="CASCADE"), nullable=False)
    stage_id: Mapped[int | None] = mapped_column(ForeignKey("wettkampf_stage.id", ondelete="SET NULL"), nullable=True)
    round_number: Mapped[int] = mapped_column(Integer, nullable=False)   # 0 = first round
    match_number: Mapped[int] = mapped_column(Integer, nullable=False)   # position within round
    p1_id: Mapped[int | None] = mapped_column(ForeignKey("wettkampf_teilnehmer.id", ondelete="SET NULL"), nullable=True)
    p2_id: Mapped[int | None] = mapped_column(ForeignKey("wettkampf_teilnehmer.id", ondelete="SET NULL"), nullable=True)
    winner_id: Mapped[int | None] = mapped_column(ForeignKey("wettkampf_teilnehmer.id", ondelete="SET NULL"), nullable=True)
    score_p1: Mapped[str | None] = mapped_column(String(20), nullable=True)
    score_p2: Mapped[str | None] = mapped_column(String(20), nullable=True)
    is_draw: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())

    wettkampf: Mapped["Wettkampf"] = relationship(back_populates="matches")
    stage: Mapped["WettkampfStage | None"] = relationship()
    p1: Mapped["WettkampfTeilnehmer | None"] = relationship(foreign_keys=[p1_id])
    p2: Mapped["WettkampfTeilnehmer | None"] = relationship(foreign_keys=[p2_id])
    winner: Mapped["WettkampfTeilnehmer | None"] = relationship(foreign_keys=[winner_id])


# ---------------------------------------------------------------------------
# Students (shared across Hauspokal + Sportfest)
# ---------------------------------------------------------------------------

class Student(Base):
    __tablename__ = "students"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    nummer: Mapped[int | None] = mapped_column(Integer, nullable=True)
    nachname: Mapped[str] = mapped_column(String(100), nullable=False)
    vorname: Mapped[str] = mapped_column(String(100), nullable=False, server_default="")
    klasse: Mapped[str] = mapped_column(String(10), nullable=False)
    class_id: Mapped[int | None] = mapped_column(ForeignKey("classes.id", ondelete="SET NULL"), nullable=True)
    jahrgang: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # Stable Abschlussklasse identity (e.g. "AK2029a"), derived from `klasse` at import
    # time. Used to match a student across school years even after their grade-based
    # `klasse` label changes ("7a" -> "8a"). See api/schoolyear.py.
    ak_code: Mapped[str | None] = mapped_column(String(20), nullable=True, index=True)
    geschlecht: Mapped[str | None] = mapped_column(String(20), nullable=True)
    geburtsdatum: Mapped[date | None] = mapped_column(Date, nullable=True)
    username: Mapped[str | None] = mapped_column(String(100), unique=True, nullable=True, index=True)
    password_hash: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Seed for generate_password() — see Teacher.password_seed.
    password_seed: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # Encrypted-at-rest plaintext of the login password, for re-display on cards /
    # the Zugangsdaten export when the password isn't seed-derived (e.g. reused from
    # an external system). See api/pw_crypto.py.
    password_enc: Mapped[str | None] = mapped_column(Text, nullable=True)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default=sql_expr.true())
    extra_fields: Mapped[dict] = mapped_column(JSON, nullable=False, server_default="{}")
    # Display alias for the Sitzplan: one of the student's first names, or a fully
    # custom name (e.g. for trans students). Null => fall back to `vorname`.
    alias: Mapped[str | None] = mapped_column(String(100), nullable=True)
    # Nachteilsausgleich — subset of [1,2,3,4,5], each an independent measure flag.
    nta: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")

    class_: Mapped["Class | None"] = relationship()
    sf_results: Mapped[list["SportfestResult"]] = relationship(back_populates="student", cascade="all, delete-orphan")
    # Kurse/WPF/A-B-Gruppen, in denen dieser Schueler steht. Nur lesend — die
    # Mitgliedschaft wird ueber StudentGroupMember gepflegt.
    group_memberships: Mapped[list["StudentGroupMember"]] = relationship(viewonly=True)


# ---------------------------------------------------------------------------
# Auth security
# ---------------------------------------------------------------------------

class AuditLog(Base):
    """Fortgeschriebenes Protokoll sicherheitsrelevanter Zugriffe (Art. 5 (2)
    DSGVO, Rechenschaftspflicht).

    Haelt bewusst **keine** personenbezogenen Inhalte fest — nur *wer* *welche
    Art* von Datensatz angefasst hat. Sonst waere das Protokoll eine zweite
    Kopie genau der Daten, die es schuetzen soll. `target` ist eine grobe
    Angabe (Klassenkuerzel, Benutzername, Anzahl), `detail` eine kurze Notiz.

    Nur schreiben, nie aendern: es gibt keinen Endpunkt, der Zeilen loescht.
    Die Schuljahresbereinigung laesst es stehen; erst nach zehn Schuljahren
    faellt ein Eintrag weg (api/retention.py, purge_old_audit).
    Uebernommen aus dem Werkstatt-Tool (backend/audit.py).
    """
    __tablename__ = "audit_log"
    __table_args__ = (Index("ix_audit_log_ts", "ts"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    ts: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    # Wer — Benutzername statt Fremdschluessel, damit die Zeile ein geloeschtes
    # Konto ueberlebt. `actor_id` nur als Hinweis, ohne FK.
    actor: Mapped[str | None] = mapped_column(String(100), nullable=True)
    actor_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    action: Mapped[str] = mapped_column(String(60), nullable=False)      # z.B. "students.credentials.download"
    target: Mapped[str] = mapped_column(String(120), nullable=False, server_default="")
    detail: Mapped[str] = mapped_column(String(255), nullable=False, server_default="")
    ip: Mapped[str] = mapped_column(String(45), nullable=False, server_default="")  # IPv6-breit


class RevokedToken(Base):
    __tablename__ = "revoked_tokens"
    __table_args__ = (Index("ix_revoked_tokens_expires", "expires_at"),)

    jti: Mapped[str] = mapped_column(String(36), primary_key=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


# ---------------------------------------------------------------------------
# Sportfest
# ---------------------------------------------------------------------------

class SportfestDiscipline(Base):
    __tablename__ = "sportfest_disciplines"

    id: Mapped[str] = mapped_column(String(30), primary_key=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.true())

    results: Mapped[list["SportfestResult"]] = relationship(back_populates="discipline", cascade="all, delete-orphan")


class SportfestResult(Base):
    __tablename__ = "sportfest_results"
    __table_args__ = (UniqueConstraint("student_id", "discipline_id", name="uq_sf_student_disc"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int] = mapped_column(
        ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True
    )
    discipline_id: Mapped[str] = mapped_column(
        String(30), ForeignKey("sportfest_disciplines.id", ondelete="CASCADE"), nullable=False
    )
    value: Mapped[float | None] = mapped_column(Float, nullable=True)
    points: Mapped[int | None] = mapped_column(Integer, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    student: Mapped["Student"] = relationship(back_populates="sf_results")
    discipline: Mapped["SportfestDiscipline"] = relationship(back_populates="results")


# ---------------------------------------------------------------------------
# Schreibraum (collaborative editor, based on EtherStud4Kids)
# ---------------------------------------------------------------------------

class SchreibraumRoom(Base):
    __tablename__ = "schreibraum_rooms"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    code: Mapped[str] = mapped_column(String(8), unique=True, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    # "next-free-line" | "add-line"
    mode: Mapped[str] = mapped_column(String(20), nullable=False, server_default="next-free-line")
    is_permanent: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default=sql_expr.true())
    # QR/join-link guests may join this room (teacher opt-in)
    allow_guests: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    # Zaehler fuer »Gastzugang neu starten«. Jedes Gast-Token merkt sich den
    # Stand bei seiner Ausgabe; erhoeht die Lehrkraft ihn, sind alle aelteren
    # Token verbraucht — so kommt die naechste Klasse an denselben gedruckten
    # QR, ohne dass die vorige noch drinsitzt.
    #
    # Bewusst ein Zaehler und kein Zeitstempel: `iat` im JWT ist auf ganze
    # Sekunden gerundet, ein Zeitvergleich koennte einen Neustart und einen
    # Beitritt in derselben Sekunde nicht auseinanderhalten.
    guest_epoch: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0", default=0)
    # Wann das Gastfenster zuletzt gestartet wurde — »Gaeste erlauben« an oder
    # neu starten. Danach schliesst es von selbst (siehe
    # api.auth.guest_minutes_left); NULL heisst Altbestand und gilt als zu.
    guests_opened_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, default=lambda: datetime.now(timezone.utc)
    )
    created_by: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="RESTRICT"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    creator: Mapped["Teacher"] = relationship()
    participants: Mapped[list["SchreibraumParticipant"]] = relationship(
        back_populates="room", cascade="all, delete-orphan"
    )
    document: Mapped["SchreibraumDocument | None"] = relationship(
        back_populates="room", uselist=False, cascade="all, delete-orphan"
    )
    action_logs: Mapped[list["SchreibraumActionLog"]] = relationship(
        back_populates="room", cascade="all, delete-orphan"
    )
    access_grants: Mapped[list["SchreibraumAccess"]] = relationship(
        back_populates="room", cascade="all, delete-orphan"
    )


class SchreibraumParticipant(Base):
    __tablename__ = "schreibraum_participants"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    room_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("schreibraum_rooms.id", ondelete="CASCADE"), nullable=False, index=True
    )
    # Link to Hauspokal identity (one of these is set; all null = QR/join-link guest)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    # QR/join-link guest: the guest token's id (stable across reconnects, no DB user row)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    color: Mapped[str] = mapped_column(String(7), nullable=False)
    session_token: Mapped[str] = mapped_column(String(36), unique=True, nullable=False, default=_uuid, index=True)
    is_teacher: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=sql_expr.false())
    is_kicked: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=sql_expr.false())
    kicked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    rejoin_allowed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=sql_expr.false())
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    room: Mapped["SchreibraumRoom"] = relationship(back_populates="participants")


class SchreibraumDocument(Base):
    __tablename__ = "schreibraum_documents"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    room_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("schreibraum_rooms.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    ydoc_state: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True)
    saved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    room: Mapped["SchreibraumRoom"] = relationship(back_populates="document")


class SchreibraumActionLog(Base):
    __tablename__ = "schreibraum_action_logs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    room_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("schreibraum_rooms.id", ondelete="CASCADE"), nullable=False, index=True
    )
    participant_name: Mapped[str] = mapped_column(String(100), nullable=False)
    action: Mapped[str] = mapped_column(String(32), nullable=False)
    detail: Mapped[str | None] = mapped_column(Text, nullable=True)
    ts: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    room: Mapped["SchreibraumRoom"] = relationship(back_populates="action_logs")


# ---------------------------------------------------------------------------
# Roles (Klassensprecher, Haussprecher, extendable)
# ---------------------------------------------------------------------------

class StudentRole(Base):
    __tablename__ = "student_roles"
    __table_args__ = (UniqueConstraint("student_id", "role_type", "scope_id", name="uq_student_role_scope"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    # "klassensprecher" | "haussprecher" | extendable
    role_type: Mapped[str] = mapped_column(String(50), nullable=False)
    # class_id for klassensprecher, haus_id for haussprecher (null for global roles)
    scope_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    assigned_by: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="SET NULL"), nullable=True)
    assigned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    student: Mapped["Student"] = relationship()
    assigner: Mapped["Teacher | None"] = relationship()


# ---------------------------------------------------------------------------
# Class Chores (Klassendienste)
# ---------------------------------------------------------------------------

class ClassChore(Base):
    __tablename__ = "class_chores"
    __table_args__ = (UniqueConstraint("class_id", "chore_name", name="uq_class_chore"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    class_id: Mapped[int] = mapped_column(ForeignKey("classes.id", ondelete="CASCADE"), nullable=False, index=True)
    chore_name: Mapped[str] = mapped_column(String(100), nullable=False)
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.true())
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="SET NULL"), nullable=True)
    assigned_by: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="SET NULL"), nullable=True)
    assigned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    student: Mapped["Student | None"] = relationship("Student")
    assigner: Mapped["Teacher | None"] = relationship("Teacher")


class ClassChoreHistory(Base):
    """Records each completed chore assignment (held ≥ COMPLETION_DAYS days)."""
    __tablename__ = "class_chore_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    class_id: Mapped[int] = mapped_column(ForeignKey("classes.id", ondelete="CASCADE"), nullable=False, index=True)
    chore_name: Mapped[str] = mapped_column(String(100), nullable=False)
    student_id: Mapped[int] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)
    assigned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    completed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    student: Mapped["Student"] = relationship("Student")


# ---------------------------------------------------------------------------
# Class Trackers (e.g. Materialgeld, Ausflug bezahlt)
# ---------------------------------------------------------------------------

class ClassTracker(Base):
    """A checklist column ("Materialgeld", "Einverstaendnis") over a roster.

    Scoped to exactly one of class_id (a Klasse) or group_id (a Kurs/WPF)."""
    __tablename__ = "class_trackers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    class_id: Mapped[int | None] = mapped_column(ForeignKey("classes.id", ondelete="CASCADE"), nullable=True, index=True)
    group_id: Mapped[int | None] = mapped_column(ForeignKey("student_groups.id", ondelete="CASCADE"), nullable=True, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    created_by: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    checks: Mapped[list["ClassTrackerCheck"]] = relationship(back_populates="tracker", cascade="all, delete-orphan")


class ClassTrackerCheck(Base):
    __tablename__ = "class_tracker_checks"
    __table_args__ = (UniqueConstraint("tracker_id", "student_id", name="uq_tracker_student"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tracker_id: Mapped[int] = mapped_column(ForeignKey("class_trackers.id", ondelete="CASCADE"), nullable=False, index=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=False)
    checked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    tracker: Mapped["ClassTracker"] = relationship(back_populates="checks")
    student: Mapped["Student"] = relationship("Student")


# ---------------------------------------------------------------------------
# Umfrage (Meinungsbarometer)
# ---------------------------------------------------------------------------

class BarometerSession(Base):
    __tablename__ = "barometer_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(8), unique=True, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    # "active" | "closed"
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="active")
    created_by: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="RESTRICT"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    # index of currently shown SLIDE (a slide may bundle several questions; -1 = lobby)
    current_question_idx: Mapped[int] = mapped_column(Integer, nullable=False, server_default="-1")
    # whether results are shown to students for current question
    results_visible: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    # visible to all teachers in the tool pool (vs. creator-only)
    shared: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    # QR/join-link guests may join this session (teacher opt-in)
    allow_guests: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    # Zaehler fuer »Gastzugang neu starten«. Jedes Gast-Token merkt sich den
    # Stand bei seiner Ausgabe; erhoeht die Lehrkraft ihn, sind alle aelteren
    # Token verbraucht — so kommt die naechste Klasse an denselben gedruckten
    # QR, ohne dass die vorige noch drinsitzt.
    #
    # Bewusst ein Zaehler und kein Zeitstempel: `iat` im JWT ist auf ganze
    # Sekunden gerundet, ein Zeitvergleich koennte einen Neustart und einen
    # Beitritt in derselben Sekunde nicht auseinanderhalten.
    guest_epoch: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0", default=0)
    # Wann das Gastfenster zuletzt gestartet wurde — »Gaeste erlauben« an oder
    # neu starten. Danach schliesst es von selbst (siehe
    # api.auth.guest_minutes_left); NULL heisst Altbestand und gilt als zu.
    guests_opened_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, default=lambda: datetime.now(timezone.utc)
    )
    # "live" (teacher shows one question at a time) | "self" (students see all questions at once)
    mode: Mapped[str] = mapped_column(String(10), nullable=False, server_default="live", default="live")
    results_public: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false(), default=False)
    # Anonym: Gaeste tippen keinen Namen ein, der Server traegt »Anonym« ein.
    anonymous: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false(), default=False)
    # Laenge des Gastfensters dieser Umfrage in Minuten. NULL = Schulvorgabe
    # (Admin › Gastzugang), 0 = offen bis die Umfrage geschlossen wird, sonst
    # 60 … 43200 (30 Tage). Gelesen in api.routers.guest._fensterlaenge.
    guest_minutes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # Wer mit eigenem Konto teilnehmen darf: "students" und/oder "teachers".
    # Gaeste regelt weiter allow_guests.
    audience: Mapped[list] = mapped_column(JSON, nullable=False, default=lambda: ["students"],
                                           server_default='["students"]')

    creator: Mapped["Teacher"] = relationship()
    questions: Mapped[list["BarometerQuestion"]] = relationship(
        back_populates="session", order_by="BarometerQuestion.order", cascade="all, delete-orphan"
    )
    responses: Mapped[list["BarometerResponse"]] = relationship(
        back_populates="session", cascade="all, delete-orphan"
    )


class BarometerQuestion(Base):
    __tablename__ = "barometer_questions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("barometer_sessions.id", ondelete="CASCADE"), nullable=False)
    order: Mapped[int] = mapped_column(Integer, nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    scale_min: Mapped[int] = mapped_column(Integer, nullable=False, server_default="1")
    scale_max: Mapped[int] = mapped_column(Integer, nullable=False, server_default="6")
    scale_min_label: Mapped[str | None] = mapped_column(String(50), nullable=True)
    scale_max_label: Mapped[str | None] = mapped_column(String(50), nullable=True)
    # "scale" | "choice" | "multi" | "text" | "number"
    kind: Mapped[str] = mapped_column(String(10), nullable=False, server_default="scale", default="scale")
    options: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")
    chart: Mapped[str | None] = mapped_column(String(20), nullable=True)
    analysis: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # shown on the same slide as the previous question
    same_slide: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false(), default=False)
    # Aussagen-Block id; consecutive questions with the same id form one block
    block: Mapped[str | None] = mapped_column(String(20), nullable=True)
    # heading shown above the question/block (block: stored on the first member)
    intro: Mapped[str | None] = mapped_column(Text, nullable=True)
    # {"question": <0-based index of the parent in the ordered question list>, "options": [option indices]}
    show_if: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # "zahlen" | "smileys_auf" | "smileys_ab"
    scale_style: Mapped[str] = mapped_column(String(20), nullable=False, server_default="zahlen", default="zahlen")
    max_choices: Mapped[int | None] = mapped_column(Integer, nullable=True)
    num_min: Mapped[float | None] = mapped_column(Float, nullable=True)
    num_max: Mapped[float | None] = mapped_column(Float, nullable=True)
    unit: Mapped[str | None] = mapped_column(String(20), nullable=True)

    session: Mapped["BarometerSession"] = relationship(back_populates="questions")
    responses: Mapped[list["BarometerResponse"]] = relationship(back_populates="question", cascade="all, delete-orphan")


class BarometerResponse(Base):
    __tablename__ = "barometer_responses"
    __table_args__ = (
        UniqueConstraint("session_id", "question_id", "student_id", name="uq_baro_student_question"),
        UniqueConstraint("session_id", "question_id", "guest_id", name="uq_baro_guest_question"),
        UniqueConstraint("session_id", "question_id", "teacher_id", name="uq_baro_teacher_question"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("barometer_sessions.id", ondelete="CASCADE"), nullable=False)
    question_id: Mapped[int] = mapped_column(ForeignKey("barometer_questions.id", ondelete="CASCADE"), nullable=False)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="SET NULL"), nullable=True)
    # QR/join-link guest: the guest token's id (dedupes anonymous votes per guest)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    # Lehrkraft, die selbst teilnimmt (audience enthaelt "teachers")
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="SET NULL"), nullable=True)
    value: Mapped[int | None] = mapped_column(Integer, nullable=True)
    text: Mapped[str | None] = mapped_column(Text, nullable=True)
    number: Mapped[float | None] = mapped_column(Float, nullable=True)
    # multi answers (sorted option indices). Not named `values` — reserved word in SQL.
    choices: Mapped[list | None] = mapped_column(JSON, nullable=True)
    answered_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    session: Mapped["BarometerSession"] = relationship(back_populates="responses")
    question: Mapped["BarometerQuestion"] = relationship(back_populates="responses")


# ---------------------------------------------------------------------------
# Punkte-Auktion
# ---------------------------------------------------------------------------

class AuctionSet(Base):
    """Reusable Auction content (title, description, prize) — the library,
    open to every teacher. An AuctionSession is one live bidding instance
    started from a set."""
    __tablename__ = "auction_sets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    prize_description: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="RESTRICT"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    creator: Mapped["Teacher"] = relationship()
    sessions: Mapped[list["AuctionSession"]] = relationship(back_populates="set")


class AuctionSession(Base):
    __tablename__ = "auction_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    set_id: Mapped[int] = mapped_column(ForeignKey("auction_sets.id", ondelete="RESTRICT"), nullable=False)
    code: Mapped[str] = mapped_column(String(8), unique=True, index=True, nullable=False)
    # "waiting" | "bidding" | "closed"
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="waiting")
    created_by: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="RESTRICT"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    winner_house_id: Mapped[int | None] = mapped_column(ForeignKey("haeuser.id", ondelete="SET NULL"), nullable=True)
    winning_bid: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # QR/join-link guests may join this session (teacher opt-in)
    allow_guests: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    # Zaehler fuer »Gastzugang neu starten«. Jedes Gast-Token merkt sich den
    # Stand bei seiner Ausgabe; erhoeht die Lehrkraft ihn, sind alle aelteren
    # Token verbraucht — so kommt die naechste Klasse an denselben gedruckten
    # QR, ohne dass die vorige noch drinsitzt.
    #
    # Bewusst ein Zaehler und kein Zeitstempel: `iat` im JWT ist auf ganze
    # Sekunden gerundet, ein Zeitvergleich koennte einen Neustart und einen
    # Beitritt in derselben Sekunde nicht auseinanderhalten.
    guest_epoch: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0", default=0)
    # Wann das Gastfenster zuletzt gestartet wurde — »Gaeste erlauben« an oder
    # neu starten. Danach schliesst es von selbst (siehe
    # api.auth.guest_minutes_left); NULL heisst Altbestand und gilt als zu.
    guests_opened_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, default=lambda: datetime.now(timezone.utc)
    )

    creator: Mapped["Teacher"] = relationship()
    set: Mapped["AuctionSet"] = relationship(back_populates="sessions")
    bids: Mapped[list["AuctionBid"]] = relationship(back_populates="session", cascade="all, delete-orphan")

    # Passthroughs so every existing read site keeps working unchanged.
    @property
    def title(self) -> str: return self.set.title
    @property
    def description(self) -> str | None: return self.set.description
    @property
    def prize_description(self) -> str | None: return self.set.prize_description


class AuctionBid(Base):
    __tablename__ = "auction_bids"
    __table_args__ = (UniqueConstraint("session_id", "house_id", name="uq_auction_house"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("auction_sessions.id", ondelete="CASCADE"), nullable=False)
    house_id: Mapped[int] = mapped_column(ForeignKey("haeuser.id", ondelete="CASCADE"), nullable=False)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="SET NULL"), nullable=True)
    amount: Mapped[int] = mapped_column(Integer, nullable=False)
    submitted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    session: Mapped["AuctionSession"] = relationship(back_populates="bids")
    house: Mapped["Haus"] = relationship()


# ---------------------------------------------------------------------------
# Bingo
# ---------------------------------------------------------------------------

class BingoSet(Base):
    """Reusable Bingo content (title, pairs, grid shape) — the library, open
    to every teacher. A BingoSession is one live instance started from a set."""
    __tablename__ = "bingo_sets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    subject: Mapped[str | None] = mapped_column(String(100), nullable=True)
    tags: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)
    max_points: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    grid_size: Mapped[int] = mapped_column(Integer, nullable=False, server_default="3")
    grid_cols: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    # target grade levels: e.g. [5,6,7] (null/empty = all grades) — mirrors Quiz.grades
    grades: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    # [{caller: str, answer: str}, ...]
    pairs: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    # Author: exactly one of created_by (teacher) / created_by_student is set.
    # Student-authored sets (created_by_student non-NULL) form the shared
    # student pool; teacher sets are hidden from students.
    created_by: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="RESTRICT"), nullable=True)
    created_by_student: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    creator: Mapped["Teacher"] = relationship()
    student_creator: Mapped["Student"] = relationship()
    sessions: Mapped[list["BingoSession"]] = relationship(back_populates="set")


class BingoSession(Base):
    __tablename__ = "bingo_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    set_id: Mapped[int] = mapped_column(ForeignKey("bingo_sets.id", ondelete="RESTRICT"), nullable=False)
    # Class the round is played with. Anonymous players' points are credited
    # to this class on close; logged-in students credit their own class.
    class_id: Mapped[int | None] = mapped_column(ForeignKey("classes.id", ondelete="SET NULL"), nullable=True)
    # Alternative zur Klasse: ein Kurs/WPF. Klassenuebergreifend, deshalb werden
    # die Punkte je Klasse der Spieler gebucht (siehe api/scoping.py).
    group_id: Mapped[int | None] = mapped_column(ForeignKey("student_groups.id", ondelete="SET NULL"), nullable=True)
    code: Mapped[str] = mapped_column(String(8), unique=True, index=True, nullable=False)
    # indices of pairs called so far (in order)
    called_indices: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    # "waiting" | "active" | "closed"
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="waiting")
    # Gesetzt, sobald die Runde ausgewertet und den Spielern ihr Ergebnis
    # geschickt wurde. Danach gibt es kein Wiederoeffnen: ein zweites
    # Schliessen wuerde dieselbe Runde ein zweites Mal verpunkten. Wer weiter
    # spielen will, setzt zurueck — das startet eine frische Runde und loescht
    # dieses Feld wieder.
    awarded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # {"<class_id>": Punkte} — beim Auswerten festgehalten, damit die Runde
    # spaeter noch sagen kann, welche Klasse was bekommen hat.
    points_by_class: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_by: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="RESTRICT"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    # QR/join-link guests may join this session (teacher opt-in)
    allow_guests: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    # Zaehler fuer »Gastzugang neu starten«. Jedes Gast-Token merkt sich den
    # Stand bei seiner Ausgabe; erhoeht die Lehrkraft ihn, sind alle aelteren
    # Token verbraucht — so kommt die naechste Klasse an denselben gedruckten
    # QR, ohne dass die vorige noch drinsitzt.
    #
    # Bewusst ein Zaehler und kein Zeitstempel: `iat` im JWT ist auf ganze
    # Sekunden gerundet, ein Zeitvergleich koennte einen Neustart und einen
    # Beitritt in derselben Sekunde nicht auseinanderhalten.
    guest_epoch: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0", default=0)
    # Wann das Gastfenster zuletzt gestartet wurde — »Gaeste erlauben« an oder
    # neu starten. Danach schliesst es von selbst (siehe
    # api.auth.guest_minutes_left); NULL heisst Altbestand und gilt als zu.
    guests_opened_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, default=lambda: datetime.now(timezone.utc)
    )

    creator: Mapped["Teacher"] = relationship()
    group: Mapped["StudentGroup | None"] = relationship()
    set: Mapped["BingoSet"] = relationship(back_populates="sessions")
    cards: Mapped[list["BingoCard"]] = relationship(back_populates="session", cascade="all, delete-orphan")

    # Passthroughs so every existing read site (join/call-pair/close/reset/
    # card generation/BingoOut serialization) keeps working unchanged.
    @property
    def title(self) -> str: return self.set.title
    @property
    def subject(self) -> str | None: return self.set.subject
    @property
    def tags(self) -> list: return self.set.tags
    @property
    def description(self) -> str | None: return self.set.description
    @property
    def max_points(self) -> int: return self.set.max_points
    @property
    def grid_size(self) -> int: return self.set.grid_size
    @property
    def grid_cols(self) -> int: return self.set.grid_cols
    @property
    def pairs(self) -> list: return self.set.pairs


class BingoCard(Base):
    __tablename__ = "bingo_cards"
    __table_args__ = (UniqueConstraint("session_id", "student_id", name="uq_bingo_student"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("bingo_sessions.id", ondelete="CASCADE"), nullable=False)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="SET NULL"), nullable=True)
    # UUID token for anonymous (non-auth) participants, stored in their localStorage
    anon_token: Mapped[str | None] = mapped_column(String(36), nullable=True, index=True)
    # Klasse, der die Punkte dieser Karte zugute kommen — bei Gaesten in einer
    # Kurs/WPF-Runde die beim Beitritt gewaehlte.
    class_id: Mapped[int | None] = mapped_column(ForeignKey("classes.id", ondelete="SET NULL"), nullable=True)
    student_name: Mapped[str] = mapped_column(String(100), nullable=False)
    # pair indices assigned to each grid cell (length = rows*cols)
    grid_indices: Mapped[list] = mapped_column(JSON, nullable=False)
    # 0-based cell positions that are marked
    marked_positions: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    has_bingo: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())

    session: Mapped["BingoSession"] = relationship(back_populates="cards")


# ---------------------------------------------------------------------------
# Exit Ticket
# ---------------------------------------------------------------------------

class ExitTicketSession(Base):
    __tablename__ = "exit_ticket_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(8), unique=True, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    question: Mapped[str] = mapped_column(Text, nullable=False)
    rating_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.true())
    # Rueckmeldung / Musterloesung der Lehrkraft; die Klasse sieht sie erst
    # nach dem Abschicken (oder wenn das Ticket geschlossen ist).
    solution: Mapped[str | None] = mapped_column(Text, nullable=True)
    # "open" | "closed"
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="open")
    created_by: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="RESTRICT"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    # QR/join-link guests may join this session (teacher opt-in)
    allow_guests: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    # Zaehler fuer »Gastzugang neu starten«. Jedes Gast-Token merkt sich den
    # Stand bei seiner Ausgabe; erhoeht die Lehrkraft ihn, sind alle aelteren
    # Token verbraucht — so kommt die naechste Klasse an denselben gedruckten
    # QR, ohne dass die vorige noch drinsitzt.
    #
    # Bewusst ein Zaehler und kein Zeitstempel: `iat` im JWT ist auf ganze
    # Sekunden gerundet, ein Zeitvergleich koennte einen Neustart und einen
    # Beitritt in derselben Sekunde nicht auseinanderhalten.
    guest_epoch: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0", default=0)
    # Wann das Gastfenster zuletzt gestartet wurde — »Gaeste erlauben« an oder
    # neu starten. Danach schliesst es von selbst (siehe
    # api.auth.guest_minutes_left); NULL heisst Altbestand und gilt als zu.
    guests_opened_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, default=lambda: datetime.now(timezone.utc)
    )

    creator: Mapped["Teacher"] = relationship()
    responses: Mapped[list["ExitTicketResponse"]] = relationship(
        back_populates="session", cascade="all, delete-orphan"
    )


class ExitTicketResponse(Base):
    __tablename__ = "exit_ticket_responses"
    __table_args__ = (UniqueConstraint("session_id", "student_id", name="uq_exit_ticket_student"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("exit_ticket_sessions.id", ondelete="CASCADE"), nullable=False)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="SET NULL"), nullable=True)
    student_name: Mapped[str] = mapped_column(String(100), nullable=False)
    # 1–5 rating, null if rating_enabled=False
    rating: Mapped[int | None] = mapped_column(Integer, nullable=True)
    comment: Mapped[str | None] = mapped_column(Text, nullable=True)
    submitted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    session: Mapped["ExitTicketSession"] = relationship(back_populates="responses")


# ---------------------------------------------------------------------------
# Caputh teams
# ---------------------------------------------------------------------------

class QuizTeam(Base):
    __tablename__ = "quiz_teams"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("quiz_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(50), nullable=False)
    color: Mapped[str | None] = mapped_column(String(20), nullable=True)

    session: Mapped["QuizSession"] = relationship()


class SchreibraumAccess(Base):
    """Who is allowed to join a room. Either a specific student or a whole class."""
    __tablename__ = "schreibraum_access"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    room_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("schreibraum_rooms.id", ondelete="CASCADE"), nullable=False, index=True
    )
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    class_id: Mapped[int | None] = mapped_column(ForeignKey("classes.id", ondelete="CASCADE"), nullable=True)

    room: Mapped["SchreibraumRoom"] = relationship(back_populates="access_grants")
    student: Mapped["Student | None"] = relationship()
    class_: Mapped["Class | None"] = relationship()


# ---------------------------------------------------------------------------
# Stundenplaner
# ---------------------------------------------------------------------------

class LessonPlan(Base):
    __tablename__ = "lesson_plans"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    teacher_id: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    fach: Mapped[str] = mapped_column(String(100), nullable=False, server_default="")
    klasse: Mapped[str] = mapped_column(String(50), nullable=False, server_default="")
    datum: Mapped[str | None] = mapped_column(String(10), nullable=True)
    dauer_min: Mapped[int] = mapped_column(Integer, nullable=False, server_default="45")
    lernziele: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    phasen: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    hausaufgaben: Mapped[str] = mapped_column(Text, nullable=False, server_default="")
    notizen: Mapped[str] = mapped_column(Text, nullable=False, server_default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    teacher: Mapped["Teacher"] = relationship()
    shares: Mapped[list["LessonPlanShare"]] = relationship(back_populates="plan", cascade="all, delete-orphan")


class LessonPlanShare(Base):
    __tablename__ = "lesson_plan_shares"
    __table_args__ = (UniqueConstraint("plan_id", "teacher_id", name="uq_lesson_share"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    plan_id: Mapped[int] = mapped_column(ForeignKey("lesson_plans.id", ondelete="CASCADE"), nullable=False, index=True)
    teacher_id: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False)

    plan: Mapped["LessonPlan"] = relationship(back_populates="shares")
    teacher: Mapped["Teacher"] = relationship()


class LessonSession(Base):
    """A 'live' run-through of a lesson plan — drives the guide sidebar's
    time-based phase highlighting. Only one active (ended_at IS NULL) session
    per teacher is expected; starting a new one ends any other active one."""
    __tablename__ = "lesson_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    plan_id: Mapped[int] = mapped_column(ForeignKey("lesson_plans.id", ondelete="CASCADE"), nullable=False, index=True)
    teacher_id: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False, index=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    plan: Mapped["LessonPlan"] = relationship()
    teacher: Mapped["Teacher"] = relationship()


class LessonMaterial(Base):
    """A file attached to a lesson-plan phase (image/PDF/office doc). Office
    docs are best-effort converted to PDF at upload time (pdf_filename)."""
    __tablename__ = "lesson_materials"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    plan_id: Mapped[int] = mapped_column(ForeignKey("lesson_plans.id", ondelete="CASCADE"), nullable=False, index=True)
    phase_id: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    stored_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    content_type: Mapped[str] = mapped_column(String(100), nullable=False)
    pdf_filename: Mapped[str | None] = mapped_column(String(255), nullable=True)
    size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    uploaded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    plan: Mapped["LessonPlan"] = relationship()


class LessonPlanClassShare(Base):
    """Scaffolding for sharing a lesson plan with a whole class. No
    student-facing read access is wired up yet — owner-side CRUD only."""
    __tablename__ = "lesson_plan_class_shares"
    __table_args__ = (UniqueConstraint("plan_id", "class_id", name="uq_lesson_class_share"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    plan_id: Mapped[int] = mapped_column(ForeignKey("lesson_plans.id", ondelete="CASCADE"), nullable=False, index=True)
    class_id: Mapped[int] = mapped_column(ForeignKey("classes.id", ondelete="CASCADE"), nullable=False)

    plan: Mapped["LessonPlan"] = relationship()
    class_: Mapped["Class"] = relationship()


class LessonObservation(Base):
    """Stundenfeedback: »Bogen zur Unterrichtsbeobachtung« nach der Handreichung
    der Studienseminare Thüringen. Ein Bogen je Person und Planung: die
    Planungsbesitzerin schreibt die Selbst-, geteilte Lehrkräfte die
    Fremdeinschätzung. Kopfdaten sind eine Momentaufnahme der Planung beim
    Anlegen (der Bogen kommt ins Portfolio und darf nicht mitwandern)."""
    __tablename__ = "lesson_observations"
    __table_args__ = (UniqueConstraint("plan_id", "author_id", name="uq_lesson_observation_author"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    plan_id: Mapped[int] = mapped_column(ForeignKey("lesson_plans.id", ondelete="CASCADE"), nullable=False, index=True)
    author_id: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False)
    art: Mapped[str] = mapped_column(String(10), nullable=False)  # "selbst" | "fremd"
    lehrperson: Mapped[str] = mapped_column(String(200), nullable=False, server_default="")
    beobachter: Mapped[str] = mapped_column(String(200), nullable=False, server_default="")
    klasse: Mapped[str] = mapped_column(String(50), nullable=False, server_default="")
    datum: Mapped[str | None] = mapped_column(String(10), nullable=True)
    fach: Mapped[str] = mapped_column(String(100), nullable=False, server_default="")
    thema: Mapped[str] = mapped_column(String(200), nullable=False, server_default="")
    ziele_liegen_vor: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    bereich: Mapped[str] = mapped_column(String(20), nullable=False, server_default="")
    kompetenz: Mapped[int | None] = mapped_column(Integer, nullable=True)
    schwerpunkte: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")  # [{text, notiz}]
    weitere: Mapped[str] = mapped_column(Text, nullable=False, server_default="")
    schlussfolgerungen: Mapped[str] = mapped_column(Text, nullable=False, server_default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    plan: Mapped["LessonPlan"] = relationship()
    author: Mapped["Teacher"] = relationship()


# ---------------------------------------------------------------------------
# Student groups (Kurse, Wahlpflicht, A/B-Gruppen — cross-class or intra-class)
# ---------------------------------------------------------------------------

class StudentGroup(Base):
    """A named grouping of students, used for point-awarding and organisation.

    group_type: "kurs" (Klasse 9/10 course split, e.g. "Kurs I")
              | "wahlpflicht" (Klasse 7+ elective, e.g. "DuG", "NaT", "Fr", "Span")
              | "ab_gruppe" (seating/work group "A"/"B", scoped to one class)
    class_id is set for group types that belong to a single class (ab_gruppe);
    left null for cross-class groups (kurs, wahlpflicht) whose member classes
    are derived from their students' class_id.
    grade is the Klassenstufe a cross-class group belongs to: "Kurs I" exists
    once per Jahrgang (9 and 10 are different courses), which is what the "10 K1"
    tag says. Null for ab_gruppe (already class-scoped) and for legacy rows whose
    grade could not be derived.
    """
    __tablename__ = "student_groups"
    __table_args__ = (UniqueConstraint("group_type", "class_id", "grade", "name", name="uq_group_type_class_grade_name"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    group_type: Mapped[str] = mapped_column(String(30), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    class_id: Mapped[int | None] = mapped_column(ForeignKey("classes.id", ondelete="CASCADE"), nullable=True)
    grade: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    class_: Mapped["Class | None"] = relationship()
    members: Mapped[list["StudentGroupMember"]] = relationship(back_populates="group", cascade="all, delete-orphan")


class StudentGroupMember(Base):
    __tablename__ = "student_group_members"
    __table_args__ = (UniqueConstraint("group_id", "student_id", name="uq_group_student"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    group_id: Mapped[int] = mapped_column(ForeignKey("student_groups.id", ondelete="CASCADE"), nullable=False, index=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=False, index=True)

    group: Mapped["StudentGroup"] = relationship(back_populates="members")
    student: Mapped["Student"] = relationship()


# ---------------------------------------------------------------------------
# Teacher assignments (prep for Klasse/Fach mapping, no UI yet)
# ---------------------------------------------------------------------------

class TeacherAssignment(Base):
    """Assigns a teacher to a subject taught in a class or cross-class group.

    e.g. Micha Müller -> Ma, class_id=5a; Micha Müller -> Ma, class_id=5b;
         Micha Müller -> Ma, group_id=<Kurs III>
    """
    __tablename__ = "teacher_assignments"
    __table_args__ = (
        UniqueConstraint("teacher_id", "subject", "class_id", "group_id", name="uq_teacher_assignment"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    teacher_id: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False, index=True)
    subject: Mapped[str] = mapped_column(String(50), nullable=False)
    class_id: Mapped[int | None] = mapped_column(ForeignKey("classes.id", ondelete="CASCADE"), nullable=True)
    group_id: Mapped[int | None] = mapped_column(ForeignKey("student_groups.id", ondelete="CASCADE"), nullable=True)

    teacher: Mapped["Teacher"] = relationship(back_populates="assignments")
    class_: Mapped["Class | None"] = relationship()
    group: Mapped["StudentGroup | None"] = relationship()


class SubjectWochenstunden(Base):
    """Weekly-hours (Wochenstunden) config per subject × grade, e.g. Ma/5 -> 4.
    Drives each teacher's total-hours computation from their assignments."""
    __tablename__ = "subject_wochenstunden"
    __table_args__ = (UniqueConstraint("subject", "grade", name="uq_subject_grade"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    subject: Mapped[str] = mapped_column(String(50), nullable=False)
    grade: Mapped[int] = mapped_column(Integer, nullable=False)
    hours: Mapped[int] = mapped_column(Integer, nullable=False)


class CalendarEntry(Base):
    """Single date or date-span calendar entry (Dienstberatung, Klassenfahrt, …).
    category = single-select AUDIENCE tier (Kollegium/Primar/Sekundar/
    Schulgemeinschaft/Ferien) — drives who can see the entry. Students only
    ever see 'Schulgemeinschaft'/'Ferien' entries (see calendar router).
    tags = free-form, colorable, multi-select descriptive labels (e.g.
    'Dienstberatung', 'Wandertag') — see CalendarTag for colors."""
    __tablename__ = "calendar_entries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    category: Mapped[str] = mapped_column(String(30), nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    all_day: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.true())
    start_time: Mapped[str | None] = mapped_column(String(5), nullable=True)  # "HH:MM", only if not all_day
    end_time: Mapped[str | None] = mapped_column(String(5), nullable=True)
    tags: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    created_by: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="RESTRICT"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    creator: Mapped["Teacher"] = relationship()


class SlideshowItem(Base):
    """One rotation slot on the Startseiten-Slideshow (kiosk display): an
    uploaded file, an external link, a calendar-tag feed, the Wochenspruch, or the singleton
    'hauspunkte' item. `position` drives both list ordering and rotation
    order. `audience` is the minimum viewer level required to see it
    ("guest" < "student" < "teacher"). `slot_days`/`slot_start`/`slot_end`
    (+ optional `slot_from`/`slot_until` date bounds) optionally restrict the
    item to a recurring weekly time window; see api/routers/slideshow.py for
    validation and warning computation."""
    __tablename__ = "slideshow_items"
    # sqlite_autoincrement: without it SQLite reuses a deleted row's rowid, which
    # would let a freshly lazy-created 'hauspunkte' item collide with a just-deleted
    # item's id (see _ensure_hauspunkte). No-op under Postgres.
    __table_args__ = {"sqlite_autoincrement": True}

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    kind: Mapped[str] = mapped_column(String(20), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default=sql_expr.true())
    audience: Mapped[str] = mapped_column(String(10), nullable=False, default="guest", server_default="guest")
    duration_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=15, server_default="15")
    media_type: Mapped[str | None] = mapped_column(String(10), nullable=True)
    stored_filename: Mapped[str | None] = mapped_column(String, nullable=True)
    original_filename: Mapped[str | None] = mapped_column(String, nullable=True)
    url: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    calendar_tags: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")
    calendar_categories: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")
    calendar_days_ahead: Mapped[int] = mapped_column(Integer, nullable=False, default=14, server_default="14")
    slot_days: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")
    slot_start: Mapped[str | None] = mapped_column(String(5), nullable=True)
    slot_end: Mapped[str | None] = mapped_column(String(5), nullable=True)
    slot_from: Mapped[date | None] = mapped_column(Date, nullable=True)
    slot_until: Mapped[date | None] = mapped_column(Date, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class CalendarTag(Base):
    """A reusable, colorable tag for calendar entries (name unique, e.g.
    'Dienstberatung' -> purple). Created ad hoc by teachers/admin from the
    Kalender UI, or seeded with the original default category set."""
    __tablename__ = "calendar_tags"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    color: Mapped[str] = mapped_column(String(20), nullable=False)  # "#rrggbb"


class SchoolSettings(Base):
    """Singleton (id=1) row for school-wide config, e.g. which Bundesland's
    Feriendaten to pull from OpenHolidaysAPI."""
    __tablename__ = "school_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    bundesland: Mapped[str] = mapped_column(String(2), nullable=False, server_default="TH")
    # Darf das Geschlecht eines Schuelers ueberhaupt nach draussen? Aus, solange
    # es niemand braucht (Art. 25 DSGVO, Voreinstellung); anschalten laesst es
    # nur ein Admin. Aus heisst: kein `geschlecht` in irgendeiner Antwort, und
    # der Sitzplan zeigt das Kaestchen »Junge/Mädchen abwechselnd« nicht an.
    show_geschlecht: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=sql_expr.false()
    )
    # Wie lange ein QR/Join-Link-Gast drinbleibt, in Minuten. Schulweit, weil
    # eine Doppelstunde anderswo anders lang ist als hier; der Admin stellt es
    # unter »Gastzugang« ein (api/routers/school.py).
    guest_token_minutes: Mapped[int] = mapped_column(
        Integer, nullable=False, default=90, server_default="90"
    )
    # Wie lange eine Schueler-Anmeldung gilt, in Minuten (Admin › Gastzugang).
    # Das Cookie ist zusaetzlich ein Sitzungs-Cookie und faellt beim Schliessen
    # des Browsers weg.
    student_token_minutes: Mapped[int] = mapped_column(
        Integer, nullable=False, default=480, server_default="480"
    )
    # Von Hand gesetzte Fächer je Werkzeug ({slug: ["Physik", ...]}). Fehlt ein
    # Slug, gelten die Voreinstellungen aus dem Frontend (lib/faecher.ts).
    tool_faecher: Mapped[dict] = mapped_column(
        JSON, nullable=False, default=dict, server_default="{}"
    )
    # Werkstatttool für die Mittagsband-Folie (api/mittagsband.py): Basisadresse
    # und API-Schlüssel, der Schlüssel verschlüsselt (pw_crypto).
    werkstatt_url: Mapped[str] = mapped_column(
        String(300), nullable=False, default="", server_default=""
    )
    werkstatt_api_key_enc: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=""
    )
    # KI direkt aus den Werkzeugen (api/ki_openrouter.py, routers/ki.py): Schalter,
    # OpenRouter-Schlüssel (verschlüsselt) und die Modellkette in der Reihenfolge,
    # in der probiert wird: [{"model": "...", "bezahlt": bool, "bild": bool}].
    # Aus, bis ein Admin es einschaltet.
    ki_enabled: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=sql_expr.false()
    )
    ki_api_key_enc: Mapped[str] = mapped_column(
        Text, nullable=False, default="", server_default=""
    )
    ki_kette: Mapped[list] = mapped_column(
        JSON, nullable=False, default=list, server_default="[]"
    )


class KiEinwilligung(Base):
    """Eine Lehrkraft hat den Hinweis zur KI-Nutzung bestätigt (Kinderschutz,
    keine personenbezogenen Daten, EU-KI-Verordnung). Eine Zeile je Lehrkraft;
    steigt KI_HINWEIS_VERSION, gilt die Bestätigung nicht mehr und wird neu
    verlangt."""
    __tablename__ = "ki_einwilligungen"

    teacher_id: Mapped[int] = mapped_column(Integer, ForeignKey("teachers.id", ondelete="CASCADE"), primary_key=True)
    version: Mapped[str] = mapped_column(String(20), nullable=False)
    accepted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


# ---------------------------------------------------------------------------
# TaskCrawler — self-paced, session-based exit game (see api/routers/exitgame.py)
# ---------------------------------------------------------------------------

class ExitGame(Base):
    """Authored content: a self-contained JSON document of ordered slides
    (explanation/example/task/door), stored as one blob in `data` — no
    per-question WS lockstep here (unlike Quiz), so relational decomposition
    isn't needed. subject/grade/tags are denormalized copies of data fields
    for library filtering without parsing the blob."""
    __tablename__ = "exitgames"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    subject: Mapped[str] = mapped_column(String(100), nullable=False, server_default="")
    grade: Mapped[str | None] = mapped_column(String(20), nullable=True)
    tags: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    asset_path: Mapped[str | None] = mapped_column(Text, nullable=True)
    data: Mapped[dict] = mapped_column(JSON, nullable=False)
    # Author: exactly one of created_by (teacher) / created_by_student is set.
    created_by: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="RESTRICT"), nullable=True)
    created_by_student: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    creator: Mapped["Teacher"] = relationship()
    student_creator: Mapped["Student"] = relationship()
    # Ohne Kaskade versucht SQLAlchemy beim Löschen eines TaskCrawlers, die
    # exitgame_id seiner Sitzungen auf NULL zu setzen — die Spalte ist NOT NULL
    # (und die FK steht auf RESTRICT), das Löschen scheiterte also immer, sobald
    # das Spiel einmal gehostet wurde. Die Versuche und deren Ereignisse hängen
    # ihrerseits an der Sitzung und gehen mit.
    sessions: Mapped[list["ExitGameSession"]] = relationship(back_populates="exitgame", cascade="all, delete-orphan")


class ExitGameSession(Base):
    """A class-scoped window during which students can start/resume their own
    attempt — not a lockstep game like QuizSession, closer in spirit to
    ExitTicketSession's open/closed status."""
    __tablename__ = "exitgame_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    exitgame_id: Mapped[int] = mapped_column(ForeignKey("exitgames.id", ondelete="RESTRICT"), nullable=False)
    class_id: Mapped[int | None] = mapped_column(ForeignKey("classes.id", ondelete="RESTRICT"), nullable=True)
    # Alternative zur Klasse: ein Kurs/WPF. Reines Berichtsetikett — das
    # TaskCrawler vergibt keine Hauspunkte.
    group_id: Mapped[int | None] = mapped_column(ForeignKey("student_groups.id", ondelete="RESTRICT"), nullable=True)
    teacher_id: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="RESTRICT"), nullable=False)
    join_code: Mapped[str] = mapped_column(String(8), unique=True, nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="open")  # open | closed
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # QR/join-link guests may join this session (teacher opt-in)
    allow_guests: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    # Zaehler fuer »Gastzugang neu starten«. Jedes Gast-Token merkt sich den
    # Stand bei seiner Ausgabe; erhoeht die Lehrkraft ihn, sind alle aelteren
    # Token verbraucht — so kommt die naechste Klasse an denselben gedruckten
    # QR, ohne dass die vorige noch drinsitzt.
    #
    # Bewusst ein Zaehler und kein Zeitstempel: `iat` im JWT ist auf ganze
    # Sekunden gerundet, ein Zeitvergleich koennte einen Neustart und einen
    # Beitritt in derselben Sekunde nicht auseinanderhalten.
    guest_epoch: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0", default=0)
    # Wann das Gastfenster zuletzt gestartet wurde — »Gaeste erlauben« an oder
    # neu starten. Danach schliesst es von selbst (siehe
    # api.auth.guest_minutes_left); NULL heisst Altbestand und gilt als zu.
    guests_opened_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, default=lambda: datetime.now(timezone.utc)
    )

    exitgame: Mapped["ExitGame"] = relationship(back_populates="sessions")
    class_: Mapped["Class | None"] = relationship()
    group: Mapped["StudentGroup | None"] = relationship()
    teacher: Mapped["Teacher"] = relationship()
    attempts: Mapped[list["ExitGameAttempt"]] = relationship(back_populates="session", cascade="all, delete-orphan")


class ExitGameAttempt(Base):
    """One participant's self-paced run through an ExitGameSession. Resumable
    — re-opening the play page gets the same row back, not a new one.

    Anyone with the join link may play (session.class_id is a reporting
    label, not a gate) — a participant is either a Student (student_id set)
    or a Teacher/admin trying it out themselves (teacher_id set), or a
    QR/join-link guest (guest_id set — the guest token's id), never more
    than one. All three owner FKs/ids are nullable so Postgres's
    NULL-is-distinct unique semantics let each identity type have its own
    one-row-per-session uniqueness without a CHECK constraint."""
    __tablename__ = "exitgame_attempts"
    __table_args__ = (
        UniqueConstraint("session_id", "student_id", name="uq_exitgame_attempt_student"),
        UniqueConstraint("session_id", "teacher_id", name="uq_exitgame_attempt_teacher"),
        UniqueConstraint("session_id", "guest_id", name="uq_exitgame_attempt_guest"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("exitgame_sessions.id", ondelete="CASCADE"), nullable=False)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    # QR/join-link guest: the guest token's id + the name they chose (no FK, no DB user row)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    guest_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="in_progress")  # in_progress | finished
    current_slide_idx: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    solved_slide_ids: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    errors_total: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    hints_total: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    easier_taken_total: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    # TaskCrawler-Boss-Folien: {slide_id: Challenge-Lauf} (challenge_lauf)
    boss_laeufe: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict, server_default="{}")
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    session: Mapped["ExitGameSession"] = relationship(back_populates="attempts")
    student: Mapped["Student | None"] = relationship()
    teacher: Mapped["Teacher | None"] = relationship()
    events: Mapped[list["ExitGameEvent"]] = relationship(back_populates="attempt", cascade="all, delete-orphan")


class TaskGeneratorDef(Base):
    """Admin-authored task generator — a declarative alternative to
    api/task_generators.py's built-in Python generators, so a topic can be
    added by an admin (question template + variable ranges + a restricted
    arithmetic answer expression, see api/expr_eval.py) without a code
    change or any code-execution surface.

    `levels` is a JSON list (1-5 entries) of
    {template, vars: {name: [min,max]}, answer_expr, hint?}, indexed the
    same way as TaskCrawler's dda.levels — position 0 = easiest."""
    __tablename__ = "task_generator_defs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    slug: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    label: Mapped[str] = mapped_column(String(100), nullable=False)
    subject: Mapped[str] = mapped_column(String(50), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, server_default="")
    levels: Mapped[list] = mapped_column(JSON, nullable=False)
    created_by: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="RESTRICT"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    creator: Mapped["Teacher"] = relationship()


class PracticeProgress(Base):
    """Per participant+topic practice state for the Übungsseite: current
    difficulty ladder position (1-5, streak-driven) and lifetime counters —
    the 'amount of tasks done' tracking teachers asked for. Open to everyone:
    a participant is a Student (student_id), a Teacher/admin trying it out
    (teacher_id) or a QR/join-link guest (guest_id — the guest token's id) —
    same pattern as ExitGameAttempt. Der Fortschritt eines Gastes lebt so
    lange wie sein Token: danach führt derselbe Name auf eine neue Zeile."""
    __tablename__ = "practice_progress"
    __table_args__ = (
        UniqueConstraint("student_id", "topic", name="uq_practice_student_topic"),
        UniqueConstraint("teacher_id", "topic", name="uq_practice_teacher_topic"),
        UniqueConstraint("guest_id", "topic", name="uq_practice_guest_topic"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    topic: Mapped[str] = mapped_column(String(50), nullable=False)  # task_generators.REGISTRY id
    difficulty: Mapped[int] = mapped_column(Integer, nullable=False, server_default="1")
    streak_correct: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    streak_wrong: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    tasks_done: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    tasks_correct: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    student: Mapped["Student"] = relationship()


class PracticeTask(Base):
    """One generated practice-task instance. The accepted answers are stored
    server-side at generation time so the check can never be steered by the
    client — the browser only ever sees the question text."""
    __tablename__ = "practice_tasks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True, index=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True, index=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True, index=True)
    topic: Mapped[str] = mapped_column(String(50), nullable=False)
    difficulty: Mapped[int] = mapped_column(Integer, nullable=False)
    question: Mapped[str] = mapped_column(Text, nullable=False)
    accept: Mapped[list] = mapped_column(JSON, nullable=False)
    hint: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Server-generated inline SVG sketch (geometry/stochastics tasks), stored
    # with the instance so question and image can never drift apart.
    image_svg: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Interactive Zahlenstrahl board (axis + prompt) for topics where the
    # student answers by placing a marker instead of typing; the accepted
    # values still live in `accept` (snapping makes exact matching valid).
    board: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    answered: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    correct: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class TimelineSet(Base):
    """Reusable Zeitstrahl content (axis, lanes, events) — the library, open
    to every teacher, following the BingoSet JSON-blob pattern. The set is
    the presentation/editing source; games (Caputh/TaskCrawler/Übung) embed a
    TimelineGameSpec built from these events (see api/timeline_engine.py)."""
    __tablename__ = "timeline_sets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    tags: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    # target grade levels: e.g. [5,6,7] (empty = all grades) — mirrors Quiz.grades
    grades: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    # {kind: "year"|"number", min, max, step?, unit?}
    axis: Mapped[dict] = mapped_column(JSON, nullable=False)
    # [{id, label, color?}, ...]
    lanes: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    # [{id, label, value, end?, lane?, info?, color?}, ...]
    events: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    # Author: exactly one of created_by (teacher) / created_by_student is set.
    created_by: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="RESTRICT"), nullable=True)
    created_by_student: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    student_creator: Mapped["Student"] = relationship()


class LueckentextSet(Base):
    """Reusable Lückentext content (cloze text with gaps) — the library, open
    to every teacher, following the BingoSet/TimelineSet JSON-blob pattern."""
    __tablename__ = "lueckentext_sets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    tags: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    # target grade levels: e.g. [5,6,7] (empty = all grades) — mirrors Quiz.grades
    grades: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    text: Mapped[str] = mapped_column(Text, nullable=False)  # cloze template with {{gap_id}} placeholders
    gaps: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")  # list of gap dicts
    distractors: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")  # extra word-bank words, never a correct answer
    # Author: exactly one of created_by (teacher) / created_by_student is set.
    created_by: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="RESTRICT"), nullable=True)
    created_by_student: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    creator: Mapped["Teacher"] = relationship()
    student_creator: Mapped["Student"] = relationship()


class LueckentextSession(Base):
    """One live play instance started from a LueckentextSet."""
    __tablename__ = "lueckentext_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    lueckentext_id: Mapped[int] = mapped_column(ForeignKey("lueckentext_sets.id", ondelete="RESTRICT"), nullable=False)
    teacher_id: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="RESTRICT"), nullable=False)
    join_code: Mapped[str] = mapped_column(String(8), unique=True, nullable=False)
    # waiting | active | finished
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="waiting")
    # Nullable on purpose: sessions hosted before this column existed have no
    # honest value, and stamping them with the migration date would lie.
    created_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # QR/join-link guests may join this session (teacher opt-in)
    allow_guests: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    # Zaehler fuer »Gastzugang neu starten«. Jedes Gast-Token merkt sich den
    # Stand bei seiner Ausgabe; erhoeht die Lehrkraft ihn, sind alle aelteren
    # Token verbraucht — so kommt die naechste Klasse an denselben gedruckten
    # QR, ohne dass die vorige noch drinsitzt.
    #
    # Bewusst ein Zaehler und kein Zeitstempel: `iat` im JWT ist auf ganze
    # Sekunden gerundet, ein Zeitvergleich koennte einen Neustart und einen
    # Beitritt in derselben Sekunde nicht auseinanderhalten.
    guest_epoch: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0", default=0)
    # Wann das Gastfenster zuletzt gestartet wurde — »Gaeste erlauben« an oder
    # neu starten. Danach schliesst es von selbst (siehe
    # api.auth.guest_minutes_left); NULL heisst Altbestand und gilt als zu.
    guests_opened_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, default=lambda: datetime.now(timezone.utc)
    )

    lueckentext: Mapped["LueckentextSet"] = relationship()
    teacher: Mapped["Teacher"] = relationship()
    participants: Mapped[list["LueckentextParticipant"]] = relationship(back_populates="session", cascade="all, delete-orphan")
    responses: Mapped[list["LueckentextResponse"]] = relationship(back_populates="session", cascade="all, delete-orphan")


class LueckentextParticipant(Base):
    __tablename__ = "lueckentext_participants"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("lueckentext_sessions.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    avatar: Mapped[str] = mapped_column(String(50), nullable=False, default="cat")
    # Wie bei QuizParticipant: erkennt denselben Gast beim Neuladen wieder,
    # statt bei jedem Beitritt eine weitere Zeile anzulegen.
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True, index=True)
    # Angemeldete werden an ihrem Konto wiedererkannt, nicht nur am Browser.
    # Eine mitspielende Lehrkraft steht nie in der Rangliste.
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="SET NULL"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    # Nicht zu erratender Schluessel fuer den eigenen PDF-Download am Ende der
    # Runde. Der Download steht Gaesten ohne Konto offen, kann also nicht an
    # einer Anmeldung haengen — die fortlaufende `id` waere im Link aber ein
    # Nachbarblatt weit entfernt (URL um eins hochzaehlen), samt Namen im
    # Dateinamen. Siehe export_participant_pdf in routers/lueckentexte.py.
    export_token: Mapped[str] = mapped_column(String(36), nullable=False, default=_uuid, index=True)
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    session: Mapped["LueckentextSession"] = relationship(back_populates="participants")
    responses: Mapped[list["LueckentextResponse"]] = relationship(back_populates="participant", cascade="all, delete-orphan")


class LueckentextResponse(Base):
    """Per-gap progress for one participant. gap_id is a plain string matching
    the gap's "id" key in LueckentextSet.gaps JSON — not a foreign key."""
    __tablename__ = "lueckentext_responses"
    __table_args__ = (UniqueConstraint("participant_id", "gap_id", name="uq_lueckentext_participant_gap"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("lueckentext_sessions.id", ondelete="CASCADE"), nullable=False)
    participant_id: Mapped[int] = mapped_column(ForeignKey("lueckentext_participants.id", ondelete="CASCADE"), nullable=False)
    gap_id: Mapped[str] = mapped_column(String(100), nullable=False)
    given_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    match: Mapped[str | None] = mapped_column(String(10), nullable=True)  # exact | near | wrong | null (unattempted)
    attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    hints_used: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    revealed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    hint_shown: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    first_attempt_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_attempt_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    solved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    session: Mapped["LueckentextSession"] = relationship(back_populates="responses")
    participant: Mapped["LueckentextParticipant"] = relationship(back_populates="responses")


class LueckentextErrorPattern(Base):
    """Best-effort cross-session tracking of a student's recurring misses on a
    specific gap, keyed by (set, normalized display name, gap) since the app
    has no student login — matches how every other game here already
    identifies "the same student" only by re-typed display name. Used to bias
    reveal_state() more generous for a name/gap pair that keeps getting missed,
    even across separate sessions of the same LueckentextSet."""
    __tablename__ = "lueckentext_error_patterns"
    __table_args__ = (UniqueConstraint("lueckentext_id", "normalized_name", "gap_id", name="uq_lueckentext_error_pattern"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    lueckentext_id: Mapped[int] = mapped_column(ForeignKey("lueckentext_sets.id", ondelete="CASCADE"), nullable=False)
    normalized_name: Mapped[str] = mapped_column(String(100), nullable=False)
    gap_id: Mapped[str] = mapped_column(String(100), nullable=False)
    miss_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    last_seen: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class ExitGameEvent(Base):
    """The detailed per-student log: one row per interaction (slide viewed,
    answer attempt, hint requested, easier-alternative offered/taken, door
    review jump). Durable audit trail teachers can review, and the input
    history the server-side DDA (api/dda.py) reads to adapt hint budgets."""
    __tablename__ = "exitgame_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    attempt_id: Mapped[int] = mapped_column(ForeignKey("exitgame_attempts.id", ondelete="CASCADE"), nullable=False, index=True)
    slide_id: Mapped[str] = mapped_column(String(100), nullable=False)
    # view | attempt | hint | success | fail | easier_offered | easier_taken | review_jump
    event_type: Mapped[str] = mapped_column(String(30), nullable=False)
    payload: Mapped[dict] = mapped_column(JSON, nullable=False, server_default="{}")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    attempt: Mapped["ExitGameAttempt"] = relationship(back_populates="events")


# ---------------------------------------------------------------------------
# Sitzplan (seating plan per class)
# ---------------------------------------------------------------------------

class SeatingPlan(Base):
    """A named room layout for a class (e.g. "Klassenraum", "Kunstraum"). The
    whole layout lives in one JSON blob (`items`) like LessonPlan.phases — loaded
    and saved as a unit by the canvas editor. Seat.student_id values reference
    students loosely (resolved to names client-side; unknown ids treated empty)."""
    __tablename__ = "seating_plans"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    # Exactly one scope is set: a Klasse (class_id) or a Kurs/WPF (group_id).
    class_id: Mapped[int | None] = mapped_column(
        ForeignKey("classes.id", ondelete="CASCADE"), nullable=True, index=True
    )
    group_id: Mapped[int | None] = mapped_column(
        ForeignKey("student_groups.id", ondelete="CASCADE"), nullable=True, index=True
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False, server_default="Klassenraum")
    # "landscape" | "portrait" — drives canvas shape and A4 PDF orientation
    orientation: Mapped[str] = mapped_column(String(20), nullable=False, server_default="landscape")
    # furniture array; each item: {id, kind, x, y, rotation, locked, label, seats:[{id, student_id, locked}]}
    items: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    class_: Mapped["Class | None"] = relationship()
    group: Mapped["StudentGroup | None"] = relationship()


# ---------------------------------------------------------------------------
# Tool availability (which audience may use/host/create/upload per tool)
# ---------------------------------------------------------------------------

class ToolAvailability(Base):
    """One allow/deny override for a (tool, capability, audience[, class|group]) tuple.

    A row's absence means "fall back": from a group row to its class row, from a
    class row to the global one (class_id and group_id both NULL), and ultimately
    to the catalog default in api/tool_catalog.py. `class_id` non-NULL = a
    per-class override a class teacher (or admin) set; `group_id` non-NULL = an
    override for one student group (in practice an A/B-Gruppe, i.e. half a class).
    At most one of the two is set. `audience` is "teacher" or "student";
    Klassensprecher count as students here. Group rows only ever bite students —
    teachers are not group members. See api/availability.py for the resolution order."""
    __tablename__ = "tool_availability"
    __table_args__ = (
        UniqueConstraint("tool_slug", "capability", "audience", "class_id", "group_id",
                         name="uq_tool_availability_scope"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tool_slug: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    capability: Mapped[str] = mapped_column(String(20), nullable=False)  # use | host | create | upload
    audience: Mapped[str] = mapped_column(String(20), nullable=False)    # teacher | student
    # NULL = global default; else scoped to this class.
    class_id: Mapped[int | None] = mapped_column(
        ForeignKey("classes.id", ondelete="CASCADE"), nullable=True, index=True
    )
    # Enger als eine Klasse: eine A/B-Gruppe. Genau eines von beiden ist gesetzt.
    group_id: Mapped[int | None] = mapped_column(
        ForeignKey("student_groups.id", ondelete="CASCADE"), nullable=True, index=True
    )
    allowed: Mapped[bool] = mapped_column(Boolean, nullable=False)
    updated_by: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="SET NULL"), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


# ---------------------------------------------------------------------------
# Admin feature grants (grant an admin area to a teacher group / individual)
# ---------------------------------------------------------------------------

class AdminFeatureGrant(Base):
    """Grants one admin feature (api/admin_features.py) to either a whole teacher
    group (``teacher_role_id`` set) or an individually trusted teacher
    (``teacher_id`` set) — exactly one of the two per row. Admins always have
    every feature regardless of grants. See api/admin_access.py."""
    __tablename__ = "admin_feature_grants"
    __table_args__ = (
        UniqueConstraint("feature_slug", "teacher_role_id", "teacher_id",
                         name="uq_admin_feature_grant"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    feature_slug: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    teacher_role_id: Mapped[int | None] = mapped_column(
        ForeignKey("teacher_roles.id", ondelete="CASCADE"), nullable=True
    )
    teacher_id: Mapped[int | None] = mapped_column(
        ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


# ---------------------------------------------------------------------------
# Fragments — TaskCards-style boards of text cards + media clippings.
# A collection is owned by a teacher; who else may see/edit it is driven
# entirely by FragmentCollectionGrant rows (see api/routers/fragments.py).
# ---------------------------------------------------------------------------

class FragmentCollection(Base):
    """A board of cards (text fragments + media clippings), owned by a teacher.

    Access is derived from FragmentCollectionGrant rows:
      * no grants                -> creator-only (private to the owner)
      * grant(all_teachers)      -> every teacher ("public") at that permission
      * grant(class, class_id=X) -> students of class X at that permission
    The owner always has full ('manage') rights, regardless of grants.
    Guests (QR / join link) get `guest_permission` when `allow_guests` is on.
    """
    __tablename__ = "fragment_collections"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    owner_teacher_id: Mapped[int] = mapped_column(
        ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False, index=True
    )
    subject: Mapped[str | None] = mapped_column(String(100), nullable=True)
    # Custom tab names (JSON list of strings); the builtin tabs live in code.
    fragment_tabs: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    # 'standard' | 'materialsammlung'. Eine Materialsammlung (z. B. aus dem
    # Curriculinator) darf nur ein Admin löschen oder wieder zur Standard-Sammlung machen.
    art: Mapped[str] = mapped_column(String(20), nullable=False, server_default="standard", default="standard")
    # Filter-Kategorien der Pinnwand: [{"klasse": 5, "einheiten": [{"id": "k5-t1", "titel": "…"}]}]
    kategorien: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]", default=list)
    # Guest (QR / join-link) access — opt-in, with a stable join code.
    allow_guests: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    guest_code: Mapped[str | None] = mapped_column(String(12), unique=True, nullable=True, index=True)
    guest_permission: Mapped[str] = mapped_column(String(20), nullable=False, server_default="read")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    owner: Mapped["Teacher"] = relationship()
    grants: Mapped[list["FragmentCollectionGrant"]] = relationship(
        back_populates="collection", cascade="all, delete-orphan"
    )
    fragments: Mapped[list["Fragment"]] = relationship(
        back_populates="collection", cascade="all, delete-orphan"
    )
    research_items: Mapped[list["ResearchItem"]] = relationship(
        back_populates="collection", cascade="all, delete-orphan"
    )


class FragmentCollectionGrant(Base):
    """One access grant on a collection for an audience group.

    grantee_type = 'all_teachers' -> every teacher       (class_id/teacher_id NULL)
    grantee_type = 'class'        -> students of class_id
    grantee_type = 'group'        -> members of student group group_id — in practice
                                     an A/B-Gruppe, i.e. half a class
    grantee_type = 'teacher'      -> one specific teacher (teacher_id) — lets an
                                     owner add a colleague to an otherwise private board
    permission   = 'read' | 'contribute' | 'manage'
    """
    __tablename__ = "fragment_collection_grants"
    __table_args__ = (
        UniqueConstraint("collection_id", "grantee_type", "class_id", "teacher_id", "group_id",
                         name="uq_fragment_grant"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    collection_id: Mapped[int] = mapped_column(
        ForeignKey("fragment_collections.id", ondelete="CASCADE"), nullable=False, index=True
    )
    grantee_type: Mapped[str] = mapped_column(String(20), nullable=False)  # 'all_teachers' | 'class' | 'group' | 'teacher'
    class_id: Mapped[int | None] = mapped_column(
        ForeignKey("classes.id", ondelete="CASCADE"), nullable=True
    )
    teacher_id: Mapped[int | None] = mapped_column(
        ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True
    )
    group_id: Mapped[int | None] = mapped_column(
        ForeignKey("student_groups.id", ondelete="CASCADE"), nullable=True
    )
    permission: Mapped[str] = mapped_column(String(20), nullable=False, server_default="read")

    collection: Mapped["FragmentCollection"] = relationship(back_populates="grants")
    class_: Mapped["Class | None"] = relationship()
    teacher: Mapped["Teacher | None"] = relationship()
    group: Mapped["StudentGroup | None"] = relationship()


class Fragment(Base):
    """A small text card in a collection tab (snippets, ideas, archive, custom)."""
    __tablename__ = "fragments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    collection_id: Mapped[int] = mapped_column(
        ForeignKey("fragment_collections.id", ondelete="CASCADE"), nullable=False, index=True
    )
    tab: Mapped[str] = mapped_column(String(100), nullable=False, server_default="snippets")
    title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    content: Mapped[str | None] = mapped_column(Text, nullable=True, server_default="")
    category: Mapped[str | None] = mapped_column(String(100), nullable=True)
    # Einordnung in die Kategorien der Sammlung (Klasse und Unterrichtseinheit, beides optional)
    klasse: Mapped[int | None] = mapped_column(Integer, nullable=True)
    einheit: Mapped[str | None] = mapped_column(String(100), nullable=True)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    # Author — lets 'contribute' grants restrict editing to a card's own creator.
    # kind = 'teacher' | 'student' | 'guest'; author_id is teacher/student PK (NULL for guests).
    author_kind: Mapped[str | None] = mapped_column(String(10), nullable=True)
    author_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    author_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    collection: Mapped["FragmentCollection"] = relationship(back_populates="fragments")


class ResearchItem(Base):
    """A research clipping in a collection — URL, text excerpt, and/or media gallery.

    Ported from foliantica; re-scoped from project_id to collection_id.
    """
    __tablename__ = "research_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    collection_id: Mapped[int] = mapped_column(
        ForeignKey("fragment_collections.id", ondelete="CASCADE"), nullable=False, index=True
    )
    tab: Mapped[str] = mapped_column(String(100), nullable=False, server_default="research")
    title: Mapped[str | None] = mapped_column(Text, nullable=True)
    url: Mapped[str | None] = mapped_column(Text, nullable=True)
    url_title: Mapped[str | None] = mapped_column(Text, nullable=True)
    url_description: Mapped[str | None] = mapped_column(Text, nullable=True)
    url_image: Mapped[str | None] = mapped_column(Text, nullable=True)
    text_content: Mapped[str | None] = mapped_column(Text, nullable=True)
    tags: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    klasse: Mapped[int | None] = mapped_column(Integer, nullable=True)
    einheit: Mapped[str | None] = mapped_column(String(100), nullable=True)
    # Werkzeug zum Öffnen wie an einer TaskCrawler-Station: {"tool", "config"}
    sim: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # 'clipping' | 'workflow' — ein Workflow zeigt text_content als Markdown und
    # als Bild entweder hochgeladene Bilder oder ein D2-Diagramm (Quelltext in d2).
    art: Mapped[str] = mapped_column(String(20), nullable=False, server_default="clipping")
    d2: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Material: Verknüpfungen zu Sims, Werkzeugen, Fragmenten oder Links ({type, ref_id, url, label})
    links: Mapped[list | None] = mapped_column(JSON, nullable=True)
    # Author — same scheme as Fragment.
    author_kind: Mapped[str | None] = mapped_column(String(10), nullable=True)
    author_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    author_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    collection: Mapped["FragmentCollection"] = relationship(back_populates="research_items")
    media: Mapped[list["ResearchMedia"]] = relationship(
        back_populates="item",
        cascade="all, delete-orphan",
        order_by="ResearchMedia.order_index",
    )


class ResearchMedia(Base):
    """One image, PDF or text document attached to a ResearchItem (multiple per item allowed)."""
    __tablename__ = "research_media"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    research_item_id: Mapped[int] = mapped_column(
        ForeignKey("research_items.id", ondelete="CASCADE"), nullable=False, index=True
    )
    kind: Mapped[str] = mapped_column(String(10), nullable=False)  # 'image' | 'pdf' | 'file'
    path: Mapped[str] = mapped_column(String(500), nullable=False)
    # Ursprünglicher Dateiname (für Dokumente: Anzeige und Download-Name)
    name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    item: Mapped["ResearchItem"] = relationship(back_populates="media")


class ToolSession(Base):
    """A joinable session for a tool that keeps no state of its own.

    Abakus, Gleichungswaage, Bildformate, Tippen und der Zeitstrahl laufen ganz
    im Browser — es gibt nichts zu hosten. Die Zeile existiert nur, damit eine
    Lehrkraft Code/QR ausgeben und den Gastzugang freischalten kann; der Code
    ist je Lehrkraft, Werkzeug und Inhalt stabil, damit ein gedruckter QR
    weiter funktioniert.
    """
    __tablename__ = "tool_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(8), unique=True, index=True, nullable=False)
    tool_slug: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    # "open" | "closed". Geschlossen laesst niemanden mehr herein, der Code
    # bleibt aber bestehen — gedruckte QR sollen nach dem Wiederoeffnen
    # weiterhin stimmen.
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="open")
    # Auf welchen Inhalt die Sitzung zeigt, wenn das Werkzeug einen hat:
    # Zeitstrahl teilt eine bestimmte Zeitleiste (TimelineSet.id). Abakus & Co.
    # haben nichts zu waehlen und lassen das Feld leer.
    ref_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_by: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    # QR/join-link guests may open this session (teacher opt-in)
    allow_guests: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    # Zaehler fuer »Gastzugang neu starten«. Jedes Gast-Token merkt sich den
    # Stand bei seiner Ausgabe; erhoeht die Lehrkraft ihn, sind alle aelteren
    # Token verbraucht — so kommt die naechste Klasse an denselben gedruckten
    # QR, ohne dass die vorige noch drinsitzt.
    #
    # Bewusst ein Zaehler und kein Zeitstempel: `iat` im JWT ist auf ganze
    # Sekunden gerundet, ein Zeitvergleich koennte einen Neustart und einen
    # Beitritt in derselben Sekunde nicht auseinanderhalten.
    guest_epoch: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0", default=0)
    # Wann das Gastfenster zuletzt gestartet wurde — »Gaeste erlauben« an oder
    # neu starten. Danach schliesst es von selbst (siehe
    # api.auth.guest_minutes_left); NULL heisst Altbestand und gilt als zu.
    guests_opened_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, default=lambda: datetime.now(timezone.utc)
    )
    # Einstellungen der Lehrkraft, die das Werkzeug selbst auslegt (Leviathan:
    # Krisenstufe, Rundenzahl, Drehbuch, abgeschaltete Ereignisse).
    settings: Mapped[dict] = mapped_column(JSON, nullable=False, server_default="{}", default=dict)
    # Für wen die Sitzung läuft (bisher nur die Challenge): eine Klasse oder ein
    # Kurs/WPF/A-B-Gruppe, wie bei Caputh und TaskCrawler (siehe api/scoping.py).
    # Beides leer heißt offen für alle — so wie alle Werkzeugsitzungen vorher.
    class_id: Mapped[int | None] = mapped_column(ForeignKey("classes.id", ondelete="SET NULL"), nullable=True)
    group_id: Mapped[int | None] = mapped_column(ForeignKey("student_groups.id", ondelete="SET NULL"), nullable=True)

    creator: Mapped["Teacher"] = relationship()


class SitzungFreigabe(Base):
    """Eine Lehrkraft teilt eine eigene Sitzung mit einer Kollegin — etwa für
    eine Vertretungsstunde. Die Kollegin darf die Sitzung dann leiten (Übersicht,
    Gastzugang, Schließen), sie gehört ihr aber nicht: kein Weiterteilen, und in
    »meine Sitzungen« steht sie nicht.

    Adressiert über die Join-Code-Registry (api/join_codes.py): ``tool`` ist der
    Schlüssel dort (»simulation« für alle Sims und Werkzeuge), ``code`` der
    Code der Sitzung. Siehe api/freigabe.py.
    """
    __tablename__ = "sitzung_freigaben"
    __table_args__ = (UniqueConstraint("tool", "code", "teacher_id", name="uq_sitzung_freigabe"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tool: Mapped[str] = mapped_column(String(30), nullable=False)
    code: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    teacher_id: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False, index=True)
    erteilt_von: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    teacher: Mapped["Teacher"] = relationship(foreign_keys=[teacher_id])


class SitzungStand(Base):
    """Stand einer Person in einer Werkzeugsitzung — eine Zeile je Teilnehmer.

    Gemeinsame Tabelle für alle Simulationen und Werkzeuge mit Lehrer-Übersicht
    (siehe api/sitzung.py, docs/plan-sitzung-dashboard-auswertung.md). Was das
    Werkzeug meldet, steht in ``daten``; wie es in Dashboard und Auswertung
    erscheint, legt das Frontend je Werkzeug fest (lib/sitzung/werkzeuge.ts).
    Teilnehmer wie überall: Schüler, Lehrkraft oder Gast (guest_id aus dem Token).
    """
    __tablename__ = "sitzung_staende"
    __table_args__ = (
        UniqueConstraint("session_id", "student_id", name="uq_sitzung_stand_student"),
        UniqueConstraint("session_id", "teacher_id", name="uq_sitzung_stand_teacher"),
        UniqueConstraint("session_id", "guest_id", name="uq_sitzung_stand_guest"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(
        ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    klasse: Mapped[str | None] = mapped_column(String(10), nullable=True)
    gast: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    daten: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict, server_default="{}")
    # was die Person gerade tut, z. B. Reiter und Aufgabe
    aktuell: Mapped[str | None] = mapped_column(String(120), nullable=True)
    beigetreten_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    aktualisiert_am: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    # gesetzt, sobald das Werkzeug »fertig« meldet (alle Aufgaben, Abgabe …)
    fertig_am: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class SimBeitrag(Base):
    """Ein abgegebenes Ergebnis aus einer Simulation — bisher: der Text, den
    jemand in der KI-Werkstatt durch das Wortnetz geschrieben hat.

    Die Simulationen rechnen sonst ganz im Browser; hier gibt es genau einen
    Grund für eine Zeile in der Datenbank: die Klasse soll ihre Ergebnisse
    nebeneinander sehen. Deshalb hängt der Beitrag an der Sitzung (dem Code)
    und nicht an einer Klasse — wer denselben QR gescannt hat, gehört dazu.

    Teilnehmer ist ein Schüler (student_id), eine Lehrkraft (teacher_id) oder
    ein Gast (guest_id, die Id aus dem Gast-Token) — dasselbe Muster wie bei
    PracticeProgress. Je Teilnehmer bleibt nur der letzte Beitrag stehen: ein
    zweiter Durchgang ersetzt den ersten, sonst füllt ein einzelnes Kind die
    Tafel.

    `wert` ist die Erwartbarkeit des Textes (0–1, geometrisches Mittel der
    gewählten Wahrscheinlichkeiten). Danach wird sortiert — oben steht der
    Text, den die Maschine am ehesten selbst geschrieben hätte.
    """
    __tablename__ = "sim_beitraege"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(
        ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    # Welches Thema des Wortnetzes (katze, …) — die Tafel gruppiert danach.
    thema: Mapped[str] = mapped_column(String(50), nullable=False, server_default="")
    text: Mapped[str] = mapped_column(Text, nullable=False)
    wert: Mapped[float] = mapped_column(Float, nullable=False, server_default="0")
    # Reglerstellung »Auswahl« (0–5) und der Fingerabdruck der Wortwahl.
    mut: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    signatur: Mapped[str] = mapped_column(String(16), nullable=False, server_default="")
    # Wozu der Beitrag gehoert:
    #   "text"   ein geschriebener Text fuer die Tafel (Station 4)
    #   "korpus" ein Satz fuer den Klassenkorpus, aus dem trainiert wird
    # Je Teilnehmer bleibt pro Art *ein* Beitrag stehen: wer einen Korpussatz
    # abgibt, verliert damit nicht seinen Text auf der Tafel.
    art: Mapped[str] = mapped_column(String(20), nullable=False, server_default="text")
    erstellt_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    session: Mapped["ToolSession"] = relationship()


class GeheimPost(Base):
    """Eine verschlüsselte Botschaft aus der Geheimbotschaft (Simulation
    »stellenwert«), von einem Teilnehmer an einen anderen derselben Sitzung.

    Absender und Empfänger stehen als Schlüssel »s:12« (Schüler), »t:3«
    (Lehrkraft) oder »g:<uuid>« (Gast) da, dazu der Name von damals — Gäste
    haben keine eigene Tabelle. Den Inhalt sieht der Empfänger erst, wenn er
    angenommen hat; abgelehnte Post bleibt ungelesen.
    """
    __tablename__ = "geheimpost"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(
        ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    von: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    von_name: Mapped[str] = mapped_column(String(100), nullable=False)
    an: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    an_name: Mapped[str] = mapped_column(String(100), nullable=False)
    # die Bytes, durch Leerzeichen getrennt — 8 Bits oder 2 Hex-Ziffern je Zeichen
    inhalt: Mapped[str] = mapped_column(Text, nullable=False)
    basis: Mapped[int] = mapped_column(Integer, nullable=False)
    # "offen" | "angenommen" | "abgelehnt"
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="offen")
    erstellt_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class BildPaar(Base):
    """Zwei Bilder zum Vergleichen: eines echt, eines von einer KI erzeugt.

    Fuer die Station »Echt oder KI?« in der KI-Werkstatt. Die Lehrkraft legt
    Paare an (zwei Dateien ablegen, das echte anklicken), die Klasse raet sie
    spaeter ueber den Sitzungscode durch.

    `gedreht` entscheidet, welches Bild im Spiel links steht — gewuerfelt beim
    Anlegen und danach fest. Es ist der Grund, warum die Antwort nicht aus dem
    Aufbau der Seite ablesbar ist: Die Spielansicht liefert die Bilder nur als
    »a« und »b«, welches davon echt ist, verraet erst die Aufloesung.

    Die Dateien liegen unter data/bildpaare/ mit zufaelligem Namen und werden
    ueber den statischen Mount /uploads/bildpaare ausgeliefert — wie bei den
    uebrigen Uploads des Hauses.
    """
    __tablename__ = "bild_paare"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    created_by: Mapped[int] = mapped_column(
        ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False, index=True)
    titel: Mapped[str] = mapped_column(String(120), nullable=False, server_default="")
    # Woran man es erkennt — wird nach dem Raten angezeigt.
    hinweis: Mapped[str] = mapped_column(Text, nullable=False, server_default="")
    echt_datei: Mapped[str] = mapped_column(String(120), nullable=False)
    ki_datei: Mapped[str] = mapped_column(String(120), nullable=False)
    gedreht: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    erstellt_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    creator: Mapped["Teacher"] = relationship()


class SnapProject(Base):
    """Ein Snap!-Programm (Berkeley) als XML-Blob.

    Snap! selbst kennt nur Datei-Export und seine eigene Cloud; hier liegt das
    Projekt stattdessen in Hauspokal, damit Schüler es an jedem Rechner
    weiterbearbeiten können. Das XML kommt aus der Snap!-API
    (`getProjectXML()`) und geht unverändert wieder an sie zurück — es wird
    absichtlich nicht geparst.

    Autor ist entweder ein Lehrer (created_by) oder ein Schüler
    (created_by_student), wie bei den übrigen Inhaltsbibliotheken. Setzt ein
    Lehrer zusätzlich class_id, wird das Projekt zur Vorlage: die Klasse sieht
    es und öffnet es, speichern kann sie es nur als eigene Kopie.
    """
    __tablename__ = "snap_projects"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    xml: Mapped[str] = mapped_column(Text, nullable=False)
    # Gesetzt = Vorlage für diese Klasse (nur bei Lehrer-Projekten sinnvoll).
    class_id: Mapped[int | None] = mapped_column(ForeignKey("classes.id", ondelete="SET NULL"), nullable=True)
    # Autor: genau eines von created_by (Lehrer) / created_by_student ist gesetzt.
    created_by: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="RESTRICT"), nullable=True)
    created_by_student: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class TippSammlung(Base):
    """Hochgeladenes Tippmaterial — Diktate und Fachbegriffe statt der
    eingebauten Lektionen.

    Eine Sammlung bringt Texte mit (die abgetippt werden) und optional eine
    eigene Wortliste für den Wortregen: so üben die Finger an genau den
    Begriffen, um die es im Fach gerade geht. Folgt dem JSON-Blob-Muster von
    LueckentextSet/BingoSet — der Inhalt liegt als JSON in der Zeile, nicht in
    eigenen Tabellen.
    """
    __tablename__ = "tipp_sammlungen"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    # [{"title": "Die Zelle", "text": "..."}]
    texts: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    # Optionale Wortliste für den Wortregen.
    words: Mapped[list] = mapped_column(JSON, nullable=False, server_default="[]")
    # {"lock_on_error": true}
    settings: Mapped[dict] = mapped_column(JSON, nullable=False, server_default="{}")
    created_by: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="RESTRICT"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    creator: Mapped["Teacher"] = relationship()


class PlayalongStueck(Base):
    """Ein Arrangement für den Play-Along: Tempo, Takt, Teile und je Stimme
    die Einsätze als Liste ``[schritt, zeichen, länge]``.

    JSON-Blob-Muster wie TippSammlung: geprüft wird beim Speichern in
    api/playalong_stueck.py. ``geteilt`` macht das Stück für alle Lehrkräfte
    der Schule sichtbar (nur lesen und kopieren).
    """
    __tablename__ = "playalong_stuecke"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    titel: Mapped[str] = mapped_column(String(200), nullable=False)
    daten: Mapped[dict] = mapped_column(JSON, nullable=False, server_default="{}")
    geteilt: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=sql_expr.false())
    created_by: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    creator: Mapped["Teacher"] = relationship()


class WettschreibenSession(Base):
    """Ein Tipp-Rennen: alle tippen denselben Text, die Balken laufen live.

    Der Text wird beim Anlegen kopiert statt verlinkt — wird die Sammlung
    später gelöscht oder geändert, bleibt das gelaufene Rennen erklärbar.
    """
    __tablename__ = "wettschreiben_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(8), unique=True, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    # »text«: alle tippen `text` ab. »wortregen«: `text` ist der Wortvorrat,
    # aus dem bei allen dieselben Wörter in derselben Folge regnen.
    modus: Mapped[str] = mapped_column(String(20), nullable=False, server_default="text", default="text")
    # lobby → laeuft → fertig
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="lobby")
    allow_guests: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="0")
    # Zaehler fuer »Gastzugang neu starten«. Jedes Gast-Token merkt sich den
    # Stand bei seiner Ausgabe; erhoeht die Lehrkraft ihn, sind alle aelteren
    # Token verbraucht — so kommt die naechste Klasse an denselben gedruckten
    # QR, ohne dass die vorige noch drinsitzt.
    #
    # Bewusst ein Zaehler und kein Zeitstempel: `iat` im JWT ist auf ganze
    # Sekunden gerundet, ein Zeitvergleich koennte einen Neustart und einen
    # Beitritt in derselben Sekunde nicht auseinanderhalten.
    guest_epoch: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0", default=0)
    # Wann das Gastfenster zuletzt gestartet wurde — »Gaeste erlauben« an oder
    # neu starten. Danach schliesst es von selbst (siehe
    # api.auth.guest_minutes_left); NULL heisst Altbestand und gilt als zu.
    guests_opened_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, default=lambda: datetime.now(timezone.utc)
    )
    created_by: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    teilnehmer: Mapped[list["WettschreibenTeilnehmer"]] = relationship(
        back_populates="session", cascade="all, delete-orphan"
    )


class WettschreibenTeilnehmer(Base):
    """Wer mitschreibt — angemeldet oder als Gast über den QR.

    Der laufende Fortschritt steht NICHT hier: er fliegt über den WebSocket und
    liegt solange im Speicher. Erst das Ergebnis am Ziel wird gespeichert, sonst
    schriebe jede Klasse bei jedem Anschlag in die Datenbank.
    """
    __tablename__ = "wettschreiben_teilnehmer"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(
        ForeignKey("wettschreiben_sessions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="SET NULL"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    # Mitspielende Lehrkraft: ihr Platz zählt in keiner Rangliste und ist für die Klasse unsichtbar.
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    # Endstand, gefüllt wenn das Rennen für diesen Teilnehmer vorbei ist.
    pos: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    anschlaege: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    fehler: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    dauer_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    session: Mapped["WettschreibenSession"] = relationship(back_populates="teilnehmer")


class TippBestenliste(Base):
    """Bestenliste der Schreibübung — eine Zeile je Person und Modus.

    Gespeichert wird nur die *beste* Leistung: sonst füllte ein einzelnes
    schnelles Kind die ganze Liste, und die hundert Plätze sagten nichts mehr
    über die Schule aus. Der Name wird beim Eintragen aus dem Konto abgeleitet,
    nie vom Browser übernommen.

    Gäste ohne Konto tragen sich nicht ein: eine Rangliste aus frei gewählten
    Namen wäre keine.
    """
    __tablename__ = "tipp_bestenliste"
    __table_args__ = (
        UniqueConstraint("modus", "student_id", name="uq_tipp_beste_student"),
        UniqueConstraint("modus", "teacher_id", name="uq_tipp_beste_teacher"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    # lektionen | wortregen | tastenjagd
    modus: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    klasse: Mapped[str | None] = mapped_column(String(10), nullable=True)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    # Die Zahl, nach der sortiert wird — je Modus etwas anderes, siehe Router.
    wert: Mapped[float] = mapped_column(Float, nullable=False)
    anschlaege: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    fehler: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    dauer_ms: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    # Woran gemessen wurde: Lektionstitel, Lektionsstufe des Spiels, …
    kontext: Mapped[str | None] = mapped_column(String(200), nullable=True)
    erreicht_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class MausBestenliste(Base):
    """Bestenliste des »Maus-Führerscheins« — eine Zeile je Person und Modus.

    Anders als bei der Schreibübung dürfen hier auch Gäste ohne Konto
    mitspielen: sie kommen über den Sitzungscode (siehe SimBeitrag) und
    tragen sich über ``guest_id`` ein statt über eine Fremdschlüssel-Beziehung
    auf ein Konto.
    """
    __tablename__ = "maus_bestenliste"
    __table_args__ = (
        UniqueConstraint("modus", "student_id", name="uq_maus_beste_student"),
        UniqueConstraint("modus", "teacher_id", name="uq_maus_beste_teacher"),
        UniqueConstraint("modus", "guest_id", name="uq_maus_beste_guest"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    # klick | doppelklick | ziehen | gesamt
    modus: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    klasse: Mapped[str | None] = mapped_column(String(10), nullable=True)
    gast: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    # Die Zahl, nach der sortiert wird — je Modus etwas anderes, siehe Router.
    wert: Mapped[float] = mapped_column(Float, nullable=False)
    dauer_ms: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    # Woran gemessen wurde: Lektionstitel, Übungsstufe, …
    kontext: Mapped[str | None] = mapped_column(String(200), nullable=True)
    erreicht_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    # Ob diese Bestleistung mit eingeschalteter Hilfestellung erzielt wurde.
    hilfe: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")


class MarkierBestenliste(Base):
    """Bestenliste der Challenge in »Markieren & Bearbeiten« — eine Zeile je
    Person und Modus, wie beim Maus-Führerschein auch für Gäste (``guest_id``).

    Anders als dort gewinnt die *kleinste* Zeit. ``session_id`` ist die Sitzung,
    in der die Bestzeit fiel — danach filtert »Diese Sitzung«.
    """
    __tablename__ = "markier_bestenliste"
    __table_args__ = (
        UniqueConstraint("modus", "student_id", name="uq_markier_beste_student"),
        UniqueConstraint("modus", "teacher_id", name="uq_markier_beste_teacher"),
        UniqueConstraint("modus", "guest_id", name="uq_markier_beste_guest"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    # markieren | bearbeiten | gemischt
    modus: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    klasse: Mapped[str | None] = mapped_column(String(10), nullable=True)
    gast: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    session_id: Mapped[int | None] = mapped_column(ForeignKey("tool_sessions.id", ondelete="SET NULL"), nullable=True)
    zeit_ms: Mapped[int] = mapped_column(Integer, nullable=False)
    aktionen: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    erreicht_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Bestenliste(Base):
    """Gemeinsame Bestenliste aller Werkzeuge — eine Zeile je Person, Werkzeug
    und Modus (docs/plan-sitzung-dashboard-auswertung.md, Phase 8).

    ``wert`` ist die Zahl, nach der gereiht wird; ob mehr oder weniger gewinnt,
    steht je Werkzeug und Modus in ``bestenliste_regeln.py``. Alles Weitere
    (Aktionen, Dauer, Fehler, Lektionstitel …) liegt in ``extra``.
    ``session_id`` ist die Sitzung, in der die Bestleistung fiel.
    """
    __tablename__ = "bestenlisten"
    __table_args__ = (
        UniqueConstraint("werkzeug", "modus", "student_id", name="uq_bestenliste_student"),
        UniqueConstraint("werkzeug", "modus", "teacher_id", name="uq_bestenliste_teacher"),
        UniqueConstraint("werkzeug", "modus", "guest_id", name="uq_bestenliste_guest"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    werkzeug: Mapped[str] = mapped_column(String(30), nullable=False, index=True)
    modus: Mapped[str] = mapped_column(String(30), nullable=False)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    klasse: Mapped[str | None] = mapped_column(String(10), nullable=True)
    gast: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    session_id: Mapped[int | None] = mapped_column(ForeignKey("tool_sessions.id", ondelete="SET NULL"), nullable=True)
    wert: Mapped[float] = mapped_column(Float, nullable=False)
    extra: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict, server_default="{}")
    erreicht_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class MarkierFortschritt(Base):
    """»Markieren & Bearbeiten«: Fortschritt einer Person in einer Sitzung — eine Zeile
    je Teilnehmer (Lektionen, Quellen-Bestzeiten, Challenge-Stand)."""
    __tablename__ = "markier_fortschritt"
    __table_args__ = (
        UniqueConstraint("session_id", "student_id", name="uq_markier_fortschritt_student"),
        UniqueConstraint("session_id", "teacher_id", name="uq_markier_fortschritt_teacher"),
        UniqueConstraint("session_id", "guest_id", name="uq_markier_fortschritt_guest"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(
        ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    klasse: Mapped[str | None] = mapped_column(String(10), nullable=True)
    gast: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    # ids der abgeschlossenen Lektionen
    lektionen: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")
    # {quelleId: beste Zeit in ms}
    quellen: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict, server_default="{}")
    # {modus: {"best_ms": int|None, "runden": int}}
    challenge: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict, server_default="{}")
    # was die Person gerade tut, z. B. Lektion und Aufgabe
    aktuell: Mapped[str | None] = mapped_column(String(120), nullable=True)
    aktualisiert_am: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class MausFortschritt(Base):
    """Fortschritt einer Person in einer Maus-Sitzung — eine Zeile je Teilnehmer,
    damit die Lehrkraft live sieht, wer welche Stufe des Führerscheins schon
    geschafft hat. Anders als die Bestenliste ist das an eine konkrete Sitzung
    gebunden, nicht global."""
    __tablename__ = "maus_fortschritt"
    __table_args__ = (
        UniqueConstraint("session_id", "student_id", name="uq_maus_fortschritt_student"),
        UniqueConstraint("session_id", "teacher_id", name="uq_maus_fortschritt_teacher"),
        UniqueConstraint("session_id", "guest_id", name="uq_maus_fortschritt_guest"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(
        ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    klasse: Mapped[str | None] = mapped_column(String(10), nullable=True)
    gast: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    hilfe: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    # {"<stufen_id>": {"punkte": int, "sterne": int, "dauer_ms": int}}
    stufen: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict, server_default="{}")
    # Liste der bestandenen Teile (1 und/oder 2).
    bestanden: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")
    aktualisiert_am: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class VerkehrPruefung(Base):
    """Bestandener Führerschein der Verkehrs-Simulation (Stufe »fuss«, später
    »rad« …) — je Schüler:in und Stufe genau einmal, wegen der Hauspunkte."""
    __tablename__ = "verkehr_pruefungen"
    __table_args__ = (UniqueConstraint("student_id", "stufe", name="uq_verkehr_pruefung_student_stufe"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=False)
    stufe: Mapped[str] = mapped_column(String(20), nullable=False)
    punkte: Mapped[int] = mapped_column(Integer, nullable=False)
    class_id: Mapped[int | None] = mapped_column(ForeignKey("classes.id", ondelete="SET NULL"), nullable=True)
    bestanden_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class MausPruefung(Base):
    """Bestandene Abschlussprüfung eines Teils des Maus-Führerscheins — je
    Schüler:in und Teil genau einmal, damit die Hauspunkte nicht doppelt
    vergeben werden."""
    __tablename__ = "maus_pruefungen"
    __table_args__ = (UniqueConstraint("student_id", "teil", name="uq_maus_pruefung_student_teil"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=False)
    teil: Mapped[int] = mapped_column(Integer, nullable=False)
    punkte: Mapped[int] = mapped_column(Integer, nullable=False)
    class_id: Mapped[int | None] = mapped_column(ForeignKey("classes.id", ondelete="SET NULL"), nullable=True)
    bestanden_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class KiKompassStand(Base):
    """KI-Kompass: Selbsteinschätzungen im Kompetenzraster und Stand des
    KI-Führerscheins (Selbst-Check + Reflexionstexte je Station).

    Zeilen ohne ``session_id`` sind der eigene Stand eines Kontos über alle
    Sitzungen hinweg (Messpunkte über Monate). Zeilen mit ``session_id``
    spiegeln den Stand in eine Sitzung, damit die Lehrkraft ihn sieht. Gäste
    haben nur solche Zeilen. Ausgaben der KI (AIS.chat) liegen hier nie,
    nur die eigenen Reflexionen."""
    __tablename__ = "ki_kompass_staende"
    __table_args__ = (
        UniqueConstraint("session_id", "student_id", name="uq_kikompass_student"),
        UniqueConstraint("session_id", "teacher_id", name="uq_kikompass_teacher"),
        UniqueConstraint("session_id", "guest_id", name="uq_kikompass_guest"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int | None] = mapped_column(
        ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=True, index=True
    )
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    klasse: Mapped[str | None] = mapped_column(String(10), nullable=True)
    gast: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    # [{"datum": "2026-11-04", "haken": ["v-0-1", ...]}, ...]
    einschaetzungen: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")
    # {"<station_id>": {"quiz": int, "reflexion": [str, ...], "erledigt_am": str|None}}
    stationen: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict, server_default="{}")
    aktualisiert_am: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class MainCharacterStand(Base):
    """Main Character: der anonyme Stand einer Figur in einer Sitzung, für die
    Klassenübersicht am Beamer. Gespeichert werden nur Klasse, Woche und die
    fünf Werte — nie Fragebogen-Antworten, Spitzname, Stärken oder Baustellen.
    Die Teilnehmer-Spalten dienen nur dazu, je Person eine Zeile zu halten;
    die Übersicht gibt sie nicht heraus."""
    __tablename__ = "main_character_staende"
    __table_args__ = (
        UniqueConstraint("session_id", "student_id", name="uq_maincharacter_student"),
        UniqueConstraint("session_id", "teacher_id", name="uq_maincharacter_teacher"),
        UniqueConstraint("session_id", "guest_id", name="uq_maincharacter_guest"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    klasse: Mapped[str] = mapped_column(String(20), nullable=False)
    woche: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # {"W": 0-100, "Z": …, "S": …, "M": …, "E": …}
    werte: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict, server_default="{}")
    aktualisiert_am: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class KiKompassMaterial(Base):
    """Gemeinsamer Materialpool des KI-Kompass: Lehrkräfte teilen Material,
    verschlagwortet nach Feld im Raster (Bereich × Stufe) und Dimension
    (mit/über/durch/trotz/ohne KI). Sichtbar für alle Lehrkräfte; ändern darf
    nur, wer es eingestellt hat, oder ein Admin."""
    __tablename__ = "ki_kompass_material"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="SET NULL"), nullable=True, index=True)
    autor: Mapped[str] = mapped_column(String(120), nullable=False)
    titel: Mapped[str] = mapped_column(String(200), nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False, server_default="")
    fach: Mapped[str] = mapped_column(String(60), nullable=False, server_default="")
    klassen: Mapped[str] = mapped_column(String(20), nullable=False, server_default="")
    bereich: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    stufe: Mapped[str] = mapped_column(String(4), nullable=False)
    dimension: Mapped[str] = mapped_column(String(10), nullable=False)
    art: Mapped[str] = mapped_column(String(80), nullable=False, server_default="")
    link: Mapped[str | None] = mapped_column(String(500), nullable=True)
    erstellt_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    geaendert_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class KiKompassPruefung(Base):
    """Bestandenes Modul des KI-Führerscheins: je Schüler·in und Modul genau
    einmal, damit die Hauspunkte nicht doppelt vergeben werden."""
    __tablename__ = "ki_kompass_pruefungen"
    __table_args__ = (UniqueConstraint("student_id", "modul", name="uq_kikompass_pruefung"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=False)
    modul: Mapped[str] = mapped_column(String(20), nullable=False)
    punkte: Mapped[int] = mapped_column(Integer, nullable=False)
    class_id: Mapped[int | None] = mapped_column(ForeignKey("classes.id", ondelete="SET NULL"), nullable=True)
    bestanden_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class LebenStand(Base):
    """»Rock your Life«: Spielstand-Zusammenfassung und Protokoll einer Person in
    einer Sitzung — eine Zeile je Teilnehmer, damit die Lehrkraft sieht, wer wo
    steht (Monat, Konto, Job, Wohnung) und was passiert ist (Protokoll).

    Der eigentliche Spielstand liegt im Browser bzw. als JSON-Datei bei den
    Schüler:innen; hier liegt nur, was die Übersicht braucht.
    """
    __tablename__ = "leben_staende"
    __table_args__ = (
        UniqueConstraint("session_id", "student_id", name="uq_leben_stand_student"),
        UniqueConstraint("session_id", "teacher_id", name="uq_leben_stand_teacher"),
        UniqueConstraint("session_id", "guest_id", name="uq_leben_stand_guest"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(
        ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    klasse: Mapped[str | None] = mapped_column(String(10), nullable=True)
    gast: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    # Name der Spielfigur und Id des Spielstands (ein Neustart = neue Id)
    figur: Mapped[str] = mapped_column(String(80), nullable=False, default="", server_default="")
    spiel_id: Mapped[str] = mapped_column(String(60), nullable=False, default="", server_default="")
    # {"tag", "datum", "konto", "sparkonto", "schulden", "job", "wohnung", "beduerfnisse", "steuern_gesamt", ...}
    zusammenfassung: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict, server_default="{}")
    # [{"tag", "stunde", "datum", "art", "text", "betrag"}]
    protokoll: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")
    aktualisiert_am: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class AlgoFortschritt(Base):
    """Algorithmen-Werkstatt: Fortschritt einer Person in einer Sitzung — eine Zeile
    je Teilnehmer (Level mit Sternen/Blöcken, Flussdiagramme, Automaten)."""
    __tablename__ = "algo_fortschritt"
    __table_args__ = (
        UniqueConstraint("session_id", "student_id", name="uq_algo_fortschritt_student"),
        UniqueConstraint("session_id", "teacher_id", name="uq_algo_fortschritt_teacher"),
        UniqueConstraint("session_id", "guest_id", name="uq_algo_fortschritt_guest"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(
        ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    klasse: Mapped[str | None] = mapped_column(String(10), nullable=True)
    gast: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    # {levelId: {"sterne": 0..3, "bloecke": int}}
    level: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict, server_default="{}")
    fluss: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")
    automat: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")
    # {key: {"sterne": 0..3, "punkte": 0..2000}}
    wertung: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict, server_default="{}")
    aktualisiert_am: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class PixelProjekt(Base):
    """Pixel-Studio: ein Pixel-Art-Projekt eines Kontos oder Gasts (Sitzung)."""
    __tablename__ = "pixel_projekte"
    __table_args__ = (
        Index("ix_pixel_projekte_student", "student_id"),
        Index("ix_pixel_projekte_teacher", "teacher_id"),
        Index("ix_pixel_projekte_guest", "guest_id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    session_id: Mapped[int | None] = mapped_column(
        ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=True, index=True
    )
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    breite: Mapped[int] = mapped_column(Integer, nullable=False)
    hoehe: Mapped[int] = mapped_column(Integer, nullable=False)
    bilder: Mapped[int] = mapped_column(Integer, nullable=False)
    daten: Mapped[dict] = mapped_column(JSON, nullable=False)
    vorschau: Mapped[str | None] = mapped_column(Text, nullable=True)
    geteilt: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    # wer es gezeichnet hat, wenn eine Lehrkraft einen Vorschlag in die Bibliothek übernommen hat
    autor: Mapped[str | None] = mapped_column(String(100), nullable=True)
    erstellt_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    aktualisiert_am: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )



class PixelVorschlag(Base):
    """Pixel-Studio: ein Bild, das Lernende für die Bibliothek vorschlagen.

    Es ist eine eingefrorene Kopie (spätere Änderungen am Projekt zählen nicht) und
    nur für die Einreichenden und die Lehrkräfte der Sitzung sichtbar. Erst wenn
    eine Lehrkraft annimmt, entsteht daraus eine geteilte Vorlage mit Autorname;
    beim Ablehnen werden die Bilddaten gelöscht.
    """
    __tablename__ = "pixel_vorschlaege"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(
        ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    projekt_id: Mapped[int | None] = mapped_column(
        ForeignKey("pixel_projekte.id", ondelete="SET NULL"), nullable=True, index=True)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    autor: Mapped[str] = mapped_column(String(100), nullable=False)
    klasse: Mapped[str | None] = mapped_column(String(50), nullable=True)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    breite: Mapped[int] = mapped_column(Integer, nullable=False)
    hoehe: Mapped[int] = mapped_column(Integer, nullable=False)
    bilder: Mapped[int] = mapped_column(Integer, nullable=False)
    daten: Mapped[dict] = mapped_column(JSON, nullable=False)
    vorschau: Mapped[str | None] = mapped_column(Text, nullable=True)
    # "offen" | "angenommen" | "abgelehnt"
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="offen", index=True)
    entschieden_von: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="SET NULL"), nullable=True)
    vorlage_id: Mapped[int | None] = mapped_column(ForeignKey("pixel_projekte.id", ondelete="SET NULL"), nullable=True)
    erstellt_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    entschieden_am: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

class PixelChallenge(Base):
    """Pixel-Studio: Klassen-Challenge einer Sitzung (Thema, Größe, Farben).

    Ablauf: »offen« (Lernende reichen je ein Bild ein) → »abstimmung« (anonyme Galerie,
    je eine Stimme, nicht fürs eigene Bild) → »beendet« (Namen und Stimmen sichtbar).
    """
    __tablename__ = "pixel_challenges"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(
        ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="SET NULL"), nullable=True)
    thema: Mapped[str] = mapped_column(String(120), nullable=False)
    breite: Mapped[int] = mapped_column(Integer, nullable=False)
    hoehe: Mapped[int] = mapped_column(Integer, nullable=False)
    # 0 = beliebig viele Farben
    max_farben: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    # feste Palette (Liste von Hex-Farben) oder None
    palette: Mapped[list | None] = mapped_column(JSON, nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="offen")
    erstellt_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class PixelEinreichung(Base):
    """Ein Bild für eine Challenge: eingefrorene Vorschau, je Teilnehmer·in eins."""
    __tablename__ = "pixel_einreichungen"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    challenge_id: Mapped[int] = mapped_column(
        ForeignKey("pixel_challenges.id", ondelete="CASCADE"), nullable=False, index=True)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    autor: Mapped[str] = mapped_column(String(100), nullable=False)
    klasse: Mapped[str | None] = mapped_column(String(50), nullable=True)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    vorschau: Mapped[str] = mapped_column(Text, nullable=False)
    erstellt_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class PixelStimme(Base):
    """Eine Stimme in der Abstimmung einer Challenge (je Teilnehmer·in eine)."""
    __tablename__ = "pixel_stimmen"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    challenge_id: Mapped[int] = mapped_column(
        ForeignKey("pixel_challenges.id", ondelete="CASCADE"), nullable=False, index=True)
    einreichung_id: Mapped[int] = mapped_column(
        ForeignKey("pixel_einreichungen.id", ondelete="CASCADE"), nullable=False, index=True)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)


class KartenSatz(Base):
    """Eine gespeicherte Karte der Lehrkraft (Kartentool »karten«).

    Hält nur die Auswahl — welche Ebenen, welche Objekte, wie nummeriert —
    als ids in die Ebenen unter data/karten/. Die Ebenen selbst bleiben
    unangetastet. Aufbau von ``inhalt`` siehe ``routers/karten.py::SatzInhalt``.
    """
    __tablename__ = "karten_saetze"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    titel: Mapped[str] = mapped_column(String(200), nullable=False)
    inhalt: Mapped[dict] = mapped_column(JSON, nullable=False)
    # Für alle Lehrkräfte sichtbar (nur die Besitzerin darf ändern)
    geteilt: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=sql_expr.false())
    created_by: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False, index=True)
    erstellt_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    aktualisiert_am: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    autor: Mapped["Teacher"] = relationship()


class KartenEbeneEigen(Base):
    """Eine von einer Lehrkraft hochgeladene Kartenebene (GeoJSON/KML/KMZ/GPX).

    Die Daten liegen umgewandelt unter data/karten/eigene/<id>.geojson —
    getrennt von den Grundebenen. Im Katalog heißt sie »eigen-<id>«.
    """
    __tablename__ = "karten_ebenen_eigen"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    titel: Mapped[str] = mapped_column(String(200), nullable=False)
    dateiname: Mapped[str] = mapped_column(String(200), nullable=False)
    # Welches Feld der Datei als Name gilt; mögliche Felder stehen in »felder«
    namensfeld: Mapped[str] = mapped_column(String(60), nullable=False, default="", server_default="")
    felder: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")
    geometrie: Mapped[str] = mapped_column(String(20), nullable=False)  # punkt | linie | flaeche | gemischt
    anzahl: Mapped[int] = mapped_column(Integer, nullable=False)
    geteilt: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=sql_expr.false())
    created_by: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False, index=True)
    erstellt_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    autor: Mapped["Teacher"] = relationship()


class KartenQuizStand(Base):
    """Fortschritt eines Teilnehmers im Kartenquiz (ToolSession »karten«).

    Teilnehmer ist ein Schüler, eine Lehrkraft oder ein Gast (guest_id aus dem
    Gast-Token) — wie bei SimBeitrag. ``antworten`` hält je Aufgabennummer
    {"richtig": bool, "versuche": int}.
    """
    __tablename__ = "karten_quiz_staende"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False, default="")
    class_id: Mapped[int | None] = mapped_column(ForeignKey("classes.id", ondelete="SET NULL"), nullable=True)
    antworten: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict, server_default="{}")
    richtig: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    erfolge: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")
    # {"beginn": ISO (erste Antwort), "serie": int, "beste_serie": int}
    verlauf: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict, server_default="{}")
    aktualisiert_am: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class ChallengeSet(Base):
    """Ein Satz aus Fakten und Challenges (Werkzeug »challenge«), als ein JSON-Dokument in ``data``.
    title/subject sind Kopien für die Bibliothek. Autor wie bei ExitGame: genau eines von created_by / created_by_student."""
    __tablename__ = "challenge_sets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    subject: Mapped[str | None] = mapped_column(String(100), nullable=True)
    data: Mapped[dict] = mapped_column(JSON, nullable=False)
    asset_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_by: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="RESTRICT"), nullable=True)
    created_by_student: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class ChallengeStand(Base):
    """Spielstand eines Teilnehmers in einer Challenge-Sitzung (ToolSession »challenge«).

    Teilnehmer ist Schüler, Lehrkraft oder Gast (wie KartenQuizStand). ``zustand``:
    {"etappe": int, "leben": int, "erledigt": [Challenge-ids]}; ``fragen``: alle Antworten in
    Reihenfolge; ``verlauf``: DDA-Snapshots (api/dda.py) mit Feld »stufe«.
    """
    __tablename__ = "challenge_staende"
    __table_args__ = (
        UniqueConstraint("session_id", "student_id", name="uq_challenge_stand_student"),
        UniqueConstraint("session_id", "teacher_id", name="uq_challenge_stand_teacher"),
        UniqueConstraint("session_id", "guest_id", name="uq_challenge_stand_guest"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False, default="")
    class_id: Mapped[int | None] = mapped_column(ForeignKey("classes.id", ondelete="SET NULL"), nullable=True)
    stufe: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    stufe_start: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    seed: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    zustand: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict, server_default="{}")
    fragen: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")
    verlauf: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")
    guete: Mapped[float] = mapped_column(Float, nullable=False, default=0.0, server_default="0")
    ergebnis: Mapped[float] = mapped_column(Float, nullable=False, default=0.0, server_default="0")
    fertig_am: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    erstellt_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    aktualisiert_am: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class ChallengeKalibrierung(Base):
    """Von der Lehrkraft bestätigte DDA-Werte einer Klasse (api/challenge_engine.py, ``vorschlag``).

    ``werte``: {"lese_wpm": {"1": int, …}, "antwortzeit": {"schnell": float, "langsam": float}};
    ``vorher``: die Werte davor (None = Standard). Keine Zeile = Standardwerte.
    """
    __tablename__ = "challenge_kalibrierungen"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    class_id: Mapped[int] = mapped_column(ForeignKey("classes.id", ondelete="CASCADE"), nullable=False, unique=True)
    werte: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    vorher: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    bestaetigt_von: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="SET NULL"), nullable=True)
    bestaetigt_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class KartenLernstand(Base):
    """Was jemand mit einem Kartensatz schon kann — über Sitzungen hinweg (api/karten_lernen.py).

    ``objekte``: je »ebene:id« Treffer, Verlauf, Verwechslungen; ``tage``: Tage mit Übung;
    ``letzte``: zuletzt gestellte Objekte (nicht gleich wiederholen).
    """
    __tablename__ = "karten_lernstaende"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    satz_id: Mapped[int] = mapped_column(ForeignKey("karten_saetze.id", ondelete="CASCADE"), nullable=False, index=True)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    objekte: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict, server_default="{}")
    tage: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")
    letzte: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")
    # Erfolge aus dem Üben ohne Sitzung (beide, aufgeholt, dranbleiben)
    erfolge: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")
    aktualisiert_am: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class VokabelLehrwerk(Base):
    """Ein Lehrwerk (Band) des Vokabeltrainers: Sprache, Jahrgang, Kapitel.

    Kapitel kommen nach und nach dazu (``VokabelKapitel``); ein Lehrwerk darf mit null
    Kapiteln beginnen. ``vorgaenger_id`` verkettet Bände (Band 2 kennt Band 1).
    """
    __tablename__ = "vokabel_lehrwerke"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    titel: Mapped[str] = mapped_column(String(200), nullable=False)
    sprache: Mapped[str] = mapped_column(String(10), nullable=False, index=True)
    jahrgang: Mapped[int | None] = mapped_column(Integer, nullable=True)
    vorgaenger_id: Mapped[int | None] = mapped_column(ForeignKey("vokabel_lehrwerke.id", ondelete="SET NULL"), nullable=True)
    # Für alle Lehrkräfte sichtbar (nur die Besitzerin darf ändern). Standard: privat.
    geteilt: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=sql_expr.false())
    created_by: Mapped[int] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False, index=True)
    aktualisiert_am: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    autor: Mapped["Teacher"] = relationship()
    kapitel: Mapped[list["VokabelKapitel"]] = relationship(
        back_populates="lehrwerk", order_by="VokabelKapitel.nr", cascade="all, delete-orphan"
    )


class VokabelKapitel(Base):
    """Ein Kapitel: Wörter, Grammatik, Übungssätze (``inhalt``, siehe api/vokabel_satz.py)."""
    __tablename__ = "vokabel_kapitel"
    __table_args__ = (UniqueConstraint("lehrwerk_id", "nr", name="uq_vokabel_kapitel_nr"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    lehrwerk_id: Mapped[int] = mapped_column(ForeignKey("vokabel_lehrwerke.id", ondelete="CASCADE"), nullable=False, index=True)
    nr: Mapped[int] = mapped_column(Integer, nullable=False)
    titel: Mapped[str] = mapped_column(String(200), nullable=False)
    inhalt: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    aktualisiert_am: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    lehrwerk: Mapped["VokabelLehrwerk"] = relationship(back_populates="kapitel")


class VokabelLernstand(Base):
    """Was jemand im Lehrwerk schon kann — über Sitzungen und Kapitel hinweg.

    ``stand``: {spuren, kategorien, tage, zeiten, log, sekunden} (frontend/src/lib/vokabeln/stand.ts).
    Der Browser rechnet den Zeitplan; der Server speichert und führt Stände zusammen.
    """
    __tablename__ = "vokabel_lernstaende"
    __table_args__ = (
        UniqueConstraint("lehrwerk_id", "student_id", name="uq_vokabel_lernstand_student"),
        UniqueConstraint("lehrwerk_id", "teacher_id", name="uq_vokabel_lernstand_teacher"),
        UniqueConstraint("lehrwerk_id", "guest_id", name="uq_vokabel_lernstand_guest"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    lehrwerk_id: Mapped[int] = mapped_column(ForeignKey("vokabel_lehrwerke.id", ondelete="CASCADE"), nullable=False, index=True)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    stand: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict, server_default="{}")
    aktualisiert_am: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class ModulEntfernt(Base):
    """Eine Aktivität, die ein Admin samt Tabellen entfernt hat (api/aktivitaeten).

    Solange die Zeile steht, lädt die API das Paket nicht und legt seine Tabellen
    nicht neu an, auch wenn der Ordner noch da ist. Löschen der Zeile + Neustart
    richtet die Aktivität wieder ein.
    """
    __tablename__ = "modul_entfernt"

    slug: Mapped[str] = mapped_column(String(60), primary_key=True)
    entfernt_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    entfernt_von: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="SET NULL"), nullable=True)


class KartenBrett(Base):
    """Öffentlicher Zugang zu den entschärften Ebenen einer eingebetteten Kartenfrage
    (Caputh/TaskCrawler). ``schluessel`` steht im Spielerbrett, ``geheim`` nie."""
    __tablename__ = "karten_bretter"

    schluessel: Mapped[str] = mapped_column(String(32), primary_key=True)
    geheim: Mapped[str] = mapped_column(String(64), nullable=False)
    ebenen: Mapped[list] = mapped_column(JSON, nullable=False, default=list)


class KompendiumMarke(Base):
    """Persönliche Markierung einer Methode im Methoden-Kompendium.

    Die Methoden selbst liegen als JSON in frontend/public/kompendium; hier steht
    nur, was eine Person dazu markiert hat (favorit | einarbeiten | unnoetig).
    Genau eines von teacher_id / student_id ist gesetzt.
    """
    __tablename__ = "kompendium_marken"
    __table_args__ = (
        UniqueConstraint("teacher_id", "methode_id", name="uq_kompendium_marke_teacher"),
        UniqueConstraint("student_id", "methode_id", name="uq_kompendium_marke_student"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True, index=True)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True, index=True)
    methode_id: Mapped[str] = mapped_column(String(80), nullable=False)
    marke: Mapped[str] = mapped_column(String(20), nullable=False)


class KlikkProfil(Base):
    """Ein anonymes Werbe-Profil aus »Klikk« für die Werbeauktion der Klasse.

    Abgegeben erst nach ausdrücklicher Zustimmung im Datenspiegel. Gespeichert
    werden nur die Merkmale (Titel + Wert), keine Belege und kein Name — die
    Teilnehmer-Spalten dienen nur dazu, dass ein zweites Abgeben das erste
    ersetzt und jemand nicht sein eigenes Profil ersteigert. ``nr`` ist die
    laufende Nummer in der Sitzung, ``firma`` die Werbefirma, die diese Person
    in der Auktion spielt.
    """
    __tablename__ = "klikk_profile"
    __table_args__ = (
        UniqueConstraint("session_id", "student_id", name="uq_klikk_profil_student"),
        UniqueConstraint("session_id", "teacher_id", name="uq_klikk_profil_teacher"),
        UniqueConstraint("session_id", "guest_id", name="uq_klikk_profil_guest"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(
        ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    nr: Mapped[int] = mapped_column(Integer, nullable=False)
    firma: Mapped[str] = mapped_column(String(40), nullable=False)
    # [{"titel": str, "wert": str, "heikel": bool}]
    merkmale: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")


class KlikkGebot(Base):
    """Ein Gebot in der Werbeauktion: wer (über sein Profil) wie viel für
    Profil ``nr`` bietet. Ein Gebot je Bieter und Runde, ein neues ersetzt es."""
    __tablename__ = "klikk_gebote"
    __table_args__ = (UniqueConstraint("session_id", "nr", "bieter_id", name="uq_klikk_gebot"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(
        ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    nr: Mapped[int] = mapped_column(Integer, nullable=False)
    bieter_id: Mapped[int] = mapped_column(ForeignKey("klikk_profile.id", ondelete="CASCADE"), nullable=False)
    betrag: Mapped[int] = mapped_column(Integer, nullable=False)
    abgegeben_am: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class KlikkBeitrag(Base):
    """Ein Beitrag im geteilten Klassen-Feed von »Klikk«: Foto-Motiv,
    Challenge-Video oder (nur Lehrkraft) eine Nachricht mit Bild.

    Freitext gibt es nur für die Lehrkraft (Schlagzeile einer Nachricht);
    Schüler·innen wählen Motive und Trends aus festen Listen, der Name ist ein
    generierter Klikk-Name (»blauer.otter.17«).
    """
    __tablename__ = "klikk_beitraege"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(
        ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    name: Mapped[str] = mapped_column(String(40), nullable=False)
    # foto | video | news
    art: Mapped[str] = mapped_column(String(10), nullable=False)
    inhalt: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict, server_default="{}")
    tag: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    erstellt_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class KlikkReaktion(Base):
    """Like und/oder Kommentar (aus einer festen Liste) einer Person zu einem Beitrag."""
    __tablename__ = "klikk_reaktionen"
    __table_args__ = (
        UniqueConstraint("beitrag_id", "student_id", name="uq_klikk_reaktion_student"),
        UniqueConstraint("beitrag_id", "teacher_id", name="uq_klikk_reaktion_teacher"),
        UniqueConstraint("beitrag_id", "guest_id", name="uq_klikk_reaktion_guest"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    beitrag_id: Mapped[int] = mapped_column(ForeignKey("klikk_beitraege.id", ondelete="CASCADE"), nullable=False, index=True)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    name: Mapped[str] = mapped_column(String(40), nullable=False)
    like: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    kommentar: Mapped[str | None] = mapped_column(String(20), nullable=True)
    erstellt_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class KlikkWoche(Base):
    """Anonyme Zusammenfassung einer gespielten Woche (nur Zähler und
    Entscheidungen, keine Namen) — für die Klassenübersicht der Lehrkraft."""
    __tablename__ = "klikk_wochen"
    __table_args__ = (
        UniqueConstraint("session_id", "student_id", name="uq_klikk_woche_student"),
        UniqueConstraint("session_id", "teacher_id", name="uq_klikk_woche_teacher"),
        UniqueConstraint("session_id", "guest_id", name="uq_klikk_woche_guest"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    werte: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict, server_default="{}")
    aktualisiert_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class MedienStand(Base):
    """»Geschichte der Medien«: geschaffte Stationen der Zeitreise und die
    Bestwerte der Spiele — eine Zeile je Konto bzw. Gast (wie beim
    TaskCrawler liegt der Stand am Server, nicht im Browser)."""
    __tablename__ = "medien_staende"
    __table_args__ = (
        UniqueConstraint("student_id", name="uq_medien_student"),
        UniqueConstraint("teacher_id", name="uq_medien_teacher"),
        UniqueConstraint("guest_id", name="uq_medien_guest"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    geschafft: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    # Gelöste Mitmach-Demos (Ids wie »morse«, »dia«) — für die Erfolge
    erprobt: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")
    eilbote: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    sortieren: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class KlikkSpielstand(Base):
    """Bestwert in einem Handy-Spiel von »Klikk« (Blöcke, Sprung, Logik) —
    eine Zeile je Person und Spiel, mehr ist besser."""
    __tablename__ = "klikk_spielstaende"
    __table_args__ = (
        UniqueConstraint("spiel", "student_id", name="uq_klikk_spiel_student"),
        UniqueConstraint("spiel", "teacher_id", name="uq_klikk_spiel_teacher"),
        UniqueConstraint("spiel", "guest_id", name="uq_klikk_spiel_guest"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    spiel: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    wert: Mapped[int] = mapped_column(Integer, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    klasse: Mapped[str | None] = mapped_column(String(10), nullable=True)
    gast: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="false")
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    guest_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    session_id: Mapped[int | None] = mapped_column(ForeignKey("tool_sessions.id", ondelete="SET NULL"), nullable=True)


class ElemonSpieler(Base):
    """Wer in einer Sitzung gerade Elemon offen hat (Klikk-Handy oder eigenes
    Spiel) — so kann man jede·n gezielt herausfordern. ``zuletzt_ms`` hält die
    Liste frisch, ``anfrage_ms`` die Wartezeit nach einer Herausforderung."""
    __tablename__ = "elemon_spieler"
    __table_args__ = (UniqueConstraint("session_id", "wer", name="uq_elemon_spieler"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    wer: Mapped[str] = mapped_column(String(50), nullable=False)
    name: Mapped[str] = mapped_column(String(40), nullable=False)
    # [{art, stufe}] — nur zum Anzeigen in der Liste
    team: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    zuletzt_ms: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    anfrage_ms: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)


class KlikkDuell(Base):
    """Elemon-Duell zweier Leute in einer Klikk-Sitzung.

    Der Server rechnet nicht: er hält die Teams, einen Zufallsstartwert und die
    Züge je Runde. Beide Handys spielen damit dieselben Regeln durch
    (``lib/klikk/elemon/kampf.ts``). ``a_wer``/``b_wer`` sind »s:12«, »t:3«
    oder »g:<uuid>«.
    """
    __tablename__ = "klikk_duelle"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    # offen (an alle) | angefragt (an b) | abgelehnt | laeuft | fertig
    status: Mapped[str] = mapped_column(String(10), nullable=False, default="offen")
    a_wer: Mapped[str] = mapped_column(String(50), nullable=False)
    a_name: Mapped[str] = mapped_column(String(40), nullable=False)
    a_team: Mapped[list] = mapped_column(JSON, nullable=False)
    b_wer: Mapped[str | None] = mapped_column(String(50), nullable=True)
    b_name: Mapped[str | None] = mapped_column(String(40), nullable=True)
    b_team: Mapped[list | None] = mapped_column(JSON, nullable=True)
    seed: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # [[zug_a | null, zug_b | null], …]
    zuege: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    sieger: Mapped[str | None] = mapped_column(String(1), nullable=True)
    erstellt_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class CurriculumPlan(Base):
    """Schulinternes Curriculum + Lehrplanabgleich einer Fachschaft (Werkzeug »curriculum«).

    Das ganze Dokument (Lehrplan-Karten, Abgleich, Themen je Klasse) liegt in
    ``data`` im Format von api/curriculum_ops.py. Alle Lehrkräfte dürfen jeden
    Plan bearbeiten — es ist ein gemeinsamer Stand der Fachschaft; Löschen und
    Gastzugang bleiben bei der anlegenden Lehrkraft. ``version`` zählt jede
    Änderung hoch, damit offene Seiten per Abfrage merken, dass es Neues gibt.
    """
    __tablename__ = "curriculum_plans"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    fach: Mapped[str] = mapped_column(String(100), nullable=False, default="Mathematik")
    owner_teacher_id: Mapped[int] = mapped_column(
        ForeignKey("teachers.id", ondelete="CASCADE"), nullable=False, index=True
    )
    data: Mapped[dict] = mapped_column(JSON, nullable=False)
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    zuletzt_von: Mapped[str | None] = mapped_column(String(120), nullable=True)
    # Gastzugang (QR / Beitrittslink) — z. B. für Kolleg·innen ohne TT-Konto.
    allow_guests: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    guest_code: Mapped[str | None] = mapped_column(String(12), unique=True, nullable=True, index=True)
    guest_permission: Mapped[str] = mapped_column(String(20), nullable=False, server_default="read")  # read | edit
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    owner: Mapped["Teacher"] = relationship()


class Ticket(Base):
    """Ticket für Fehler, Wünsche und Verbesserungen an TT. Jedes Konto darf
    eines anlegen und abstimmen; den Status setzt nur ein Admin."""
    __tablename__ = "tickets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    art: Mapped[str] = mapped_column(String(20), nullable=False)        # fehler | wunsch | verbesserung | frage
    prio: Mapped[str] = mapped_column(String(20), nullable=False)       # dringend | hoch | normal | nice
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default="offen", index=True)
    titel: Mapped[str] = mapped_column(String(200), nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False, server_default="")
    bereich: Mapped[str] = mapped_column(String(80), nullable=False, server_default="")
    # Betroffenes Feature: id aus features.yml (leer = keins gewählt)
    feature: Mapped[str] = mapped_column(String(60), nullable=False, server_default="", index=True)
    # »t:<id>« oder »s:<id>«, damit Lehrkräfte und Lernende im selben Feld stehen
    autor_key: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    autor: Mapped[str] = mapped_column(String(120), nullable=False)
    antwort: Mapped[str] = mapped_column(Text, nullable=False, server_default="")
    # Admin-Checkliste: [{"t": "…", "done": false}]
    notizen: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")
    # Zeiterfassung (nur Admin): [{"start": ISO, "minuten": int | None, "notiz": str}],
    # minuten None = Uhr läuft
    zeiten: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")
    # Angehängte Screenshots: Dateinamen in data/tickets (siehe routers/tickets.py)
    bilder: Mapped[list] = mapped_column(JSON, nullable=False, default=list, server_default="[]")
    # Stabile Kennung für Export/Import zwischen Instanzen (Schule ↔ zu Hause)
    uid: Mapped[str] = mapped_column(String(36), nullable=False, default=_uuid, index=True)
    erstellt_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    geaendert_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    stimmen: Mapped[list["TicketStimme"]] = relationship(cascade="all, delete-orphan", passive_deletes=True)


class TicketStimme(Base):
    """Eine Stimme je Konto und Ticket."""
    __tablename__ = "ticket_stimmen"
    __table_args__ = (UniqueConstraint("ticket_id", "waehler", name="uq_ticket_stimme"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    ticket_id: Mapped[int] = mapped_column(ForeignKey("tickets.id", ondelete="CASCADE"), nullable=False, index=True)
    waehler: Mapped[str] = mapped_column(String(20), nullable=False)


class WikiSeite(Base):
    """Wiki-Seite in Markdown. Lesen darf jedes Konto, schreiben jede Lehrkraft;
    löschen nur, wer sie angelegt hat, oder ein Admin."""
    __tablename__ = "wiki_seiten"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    slug: Mapped[str] = mapped_column(String(120), unique=True, nullable=False, index=True)
    titel: Mapped[str] = mapped_column(String(200), nullable=False)
    kategorie: Mapped[str] = mapped_column(String(80), nullable=False, server_default="")
    inhalt: Mapped[str] = mapped_column(Text, nullable=False, server_default="")
    # Seite zu einem Feature (id aus features.yml); das ☰-Menü der Werkzeuge öffnet sie
    feature: Mapped[str] = mapped_column(String(60), nullable=False, server_default="", index=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="SET NULL"), nullable=True)
    autor: Mapped[str] = mapped_column(String(120), nullable=False)
    geaendert_von: Mapped[str] = mapped_column(String(120), nullable=False, server_default="")
    erstellt_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    geaendert_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class BestiariumSperre(Base):
    """Bestiarium, geteilte Welt: Wer ein Wesen getroffen hat, sperrt es für alle in der Sitzung für kurze Zeit.
    So kann man ein Gebiet nicht hoch und runter abgrasen, und Mitspielende finden das Wesen erst nach der Sperre wieder.
    Die Zeit liefert der Server (bis), nie der Browser."""
    __tablename__ = "bestiarium_sperren"
    __table_args__ = (UniqueConstraint("session_id", "wesen_id", name="uq_bestiarium_sperre"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    wesen_id: Mapped[str] = mapped_column(String(60), nullable=False)
    bis: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    von: Mapped[str] = mapped_column(String(100), nullable=False, server_default="")


class BestiariumMimik(Base):
    """Bestiarium, geteilte Welt: Der Hort einer Mimik. Wer gegen sie verliert, füllt ihn mit den eigenen Talern;
    wer sie besiegt, bekommt alles darin. Die Zuteilung geschieht in einer Zeile unter Sperre: Es gewinnt, wer zuerst meldet."""
    __tablename__ = "bestiarium_mimiken"
    __table_args__ = (UniqueConstraint("session_id", "truhe", name="uq_bestiarium_mimik"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    truhe: Mapped[str] = mapped_column(String(80), nullable=False)
    schatz: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    besiegt_am: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    besiegt_von: Mapped[str | None] = mapped_column(String(100), nullable=True)


class BestiariumTausch(Base):
    """Bestiarium, geteilte Welt: Ein Tauschangebot für doppelte Karten. Wer ein Wesen mehrfach gewonnen hat, bietet eine Kopie an
    (``gibt``) und wünscht sich eine bestimmte Karte (``will``) oder irgendeine. Nimmt jemand an, geht seine Karte
    (``bekommt``) beim Anbietenden ein, sobald der sie abholt."""
    __tablename__ = "bestiarium_tausch"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    von_key: Mapped[str] = mapped_column(String(60), nullable=False)
    von_name: Mapped[str] = mapped_column(String(100), nullable=False)
    gibt: Mapped[str] = mapped_column(String(60), nullable=False)
    will: Mapped[str | None] = mapped_column(String(60), nullable=True)
    # offen | getauscht | zurueck
    status: Mapped[str] = mapped_column(String(12), nullable=False, server_default="offen")
    mit_key: Mapped[str | None] = mapped_column(String(60), nullable=True)
    mit_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    bekommt: Mapped[str | None] = mapped_column(String(60), nullable=True)
    abgeholt: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    erstellt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class BestiariumDuellWunsch(Base):
    """Bestiarium, geteilte Welt: Eintrag in der Duell-Liste. Wer hier steht, will gegen jemanden aus der Sitzung duellieren.
    Der Server paart Einträge mit ähnlicher Stufe (je länger jemand wartet, desto weiter die Spanne) oder jemand fordert direkt."""
    __tablename__ = "bestiarium_duell_wunsch"
    __table_args__ = (UniqueConstraint("session_id", "key", name="uq_bestiarium_duell_wunsch"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    key: Mapped[str] = mapped_column(String(60), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    stufe: Mapped[int] = mapped_column(Integer, nullable=False)
    seit: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class BestiariumDuellPartie(Base):
    """Bestiarium, geteilte Welt: ein Duell zwischen zwei Spielenden. Ablauf: angefragt (beide haben bis ``frist`` Zeit beizutreten)
    → aufstellung (jede Seite meldet ihr Deck mit ``groesse`` Karten) → laeuft (die Züge kommen in ``zuege``) → beendet.
    Daneben: verfallen (jemand kam nicht), abgelehnt. Die Regeln rechnen beide Browser gleich aus ``saat`` und den Zügen;
    der Server reicht nur weiter. Seite a ist im Duell Seite 0, b Seite 1."""
    __tablename__ = "bestiarium_duell_partie"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    a_key: Mapped[str] = mapped_column(String(60), nullable=False)
    a_name: Mapped[str] = mapped_column(String(100), nullable=False)
    a_stufe: Mapped[int] = mapped_column(Integer, nullable=False)
    b_key: Mapped[str] = mapped_column(String(60), nullable=False)
    b_name: Mapped[str] = mapped_column(String(100), nullable=False)
    b_stufe: Mapped[int] = mapped_column(Integer, nullable=False)
    # angefragt | aufstellung | laeuft | beendet | verfallen | abgelehnt
    status: Mapped[str] = mapped_column(String(12), nullable=False, server_default="angefragt")
    frist: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    saat: Mapped[int] = mapped_column(Integer, nullable=False)
    a_da: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    b_da: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    a_groesse: Mapped[int | None] = mapped_column(Integer, nullable=True)
    b_groesse: Mapped[int | None] = mapped_column(Integer, nullable=True)
    a_deck: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    b_deck: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    zuege: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    a_gesehen: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    b_gesehen: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # sieg0 | sieg1 | remis (Seite 0 = a)
    ergebnis: Mapped[str | None] = mapped_column(String(8), nullable=True)
    erstellt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class BestiariumTauschenWunsch(Base):
    """Bestiarium, Tauschen (live): Eintrag in der Liste derer, die gerade tauschen möchten. Andere fragen sie von hier aus an."""
    __tablename__ = "bestiarium_tauschen_wunsch"
    __table_args__ = (UniqueConstraint("session_id", "key", name="uq_bestiarium_tauschen_wunsch"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    key: Mapped[str] = mapped_column(String(60), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    seit: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    # letzte Abfrage der Welt durch diese Person: Wer länger nicht mehr da war, steht nicht mehr in der Liste
    gesehen: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class BestiariumTauschenPartie(Base):
    """Bestiarium, Tauschen (live): ein Tauschfenster zweier Spielender. Ablauf: angefragt (``b`` hat bis ``frist`` Zeit zuzusagen)
    → offen (beide legen Karten ins Gebot, sperren es und stimmen zu; jede Änderung am Gebot löst alle Sperren und Zusagen)
    → getauscht (beide haben zugestimmt; jede Seite holt ihr Ergebnis genau einmal ab). Daneben: abgelehnt, abgebrochen, verfallen.
    Die Karten selbst liegen im Browser; der Server hält nur die Gebote (Kennungen) und den Ablauf. Seite a hat angefragt."""
    __tablename__ = "bestiarium_tauschen_partie"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("tool_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    a_key: Mapped[str] = mapped_column(String(60), nullable=False)
    a_name: Mapped[str] = mapped_column(String(100), nullable=False)
    b_key: Mapped[str] = mapped_column(String(60), nullable=False)
    b_name: Mapped[str] = mapped_column(String(100), nullable=False)
    # angefragt | offen | getauscht | abgelehnt | abgebrochen | verfallen
    status: Mapped[str] = mapped_column(String(12), nullable=False, server_default="angefragt")
    frist: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    a_gebot: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    b_gebot: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    a_fest: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    b_fest: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    a_ok: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    b_ok: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    a_abgeholt: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    b_abgeholt: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=sql_expr.false())
    a_gesehen: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    b_gesehen: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    erstellt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class ModulStand(Base):
    """Spielstand eines Kontos in einem Modul (api/routers/speicher.py) — eine Zeile je Person.

    Anders als ``SitzungStand`` hängt er an keiner Sitzung, sondern wandert mit
    dem Konto auf andere Geräte. Gäste haben keinen. Aufbewahrung: retention.py.
    """
    __tablename__ = "modul_staende"
    __table_args__ = (
        UniqueConstraint("slug", "student_id", name="uq_modul_stand_student"),
        UniqueConstraint("slug", "teacher_id", name="uq_modul_stand_teacher"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    slug: Mapped[str] = mapped_column(String(64), nullable=False)
    student_id: Mapped[int | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"), nullable=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True)
    daten: Mapped[dict] = mapped_column(JSON, nullable=False)
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1, server_default="1")
    aktualisiert_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class KontoErfolg(Base):
    """Ein erreichter Erfolg eines Kontos (api/routers/erfolge.py).

    Werte meldet der Browser; daraus entstehen nie Hauspunkte. Bleibt, solange
    es das Konto gibt.
    """
    __tablename__ = "konto_erfolge"
    __table_args__ = (
        UniqueConstraint("slug", "erfolg", "student_id", name="uq_konto_erfolg_student"),
        UniqueConstraint("slug", "erfolg", "teacher_id", name="uq_konto_erfolg_teacher"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    slug: Mapped[str] = mapped_column(String(64), nullable=False)
    erfolg: Mapped[str] = mapped_column(String(80), nullable=False)
    student_id: Mapped[int | None] = mapped_column(
        ForeignKey("students.id", ondelete="CASCADE"), nullable=True, index=True)
    teacher_id: Mapped[int | None] = mapped_column(
        ForeignKey("teachers.id", ondelete="CASCADE"), nullable=True, index=True)
    wert: Mapped[int] = mapped_column(Integer, nullable=False, default=1, server_default="1")
    erreicht_am: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
