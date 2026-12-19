CREATE TABLE IF NOT EXISTS students (
  student_id VARCHAR(32) PRIMARY KEY,
  profile LONGTEXT NOT NULL,
  revision BIGINT NOT NULL CHECK (revision >= 0)
);

CREATE TABLE IF NOT EXISTS course_records (
  student_id VARCHAR(32) NOT NULL,
  position_no INT NOT NULL CHECK (position_no >= 0),
  record_id VARCHAR(128) NOT NULL,
  course_id VARCHAR(128) NOT NULL,
  grade VARCHAR(4) NOT NULL CHECK (grade IN ('A+','A','B+','B','C+','C','D+','D','F','P','NP')),
  semester INT NOT NULL CHECK (semester BETWEEN 1 AND 8),
  details LONGTEXT NOT NULL,
  PRIMARY KEY (student_id, record_id),
  UNIQUE (student_id, course_id),
  UNIQUE (student_id, position_no),
  FOREIGN KEY (student_id) REFERENCES students(student_id)
);

CREATE TABLE IF NOT EXISTS point_entries (
  student_id VARCHAR(32) NOT NULL,
  position_no INT NOT NULL CHECK (position_no >= 0),
  entry_id VARCHAR(128) NOT NULL,
  points INT NOT NULL CHECK (points BETWEEN 0 AND 200),
  approved BOOLEAN NOT NULL CHECK (approved IN (TRUE, FALSE)),
  details LONGTEXT NOT NULL,
  PRIMARY KEY (student_id, entry_id),
  UNIQUE (student_id, position_no),
  FOREIGN KEY (student_id) REFERENCES students(student_id)
);

CREATE TABLE IF NOT EXISTS student_accounts (
  student_id VARCHAR(32) PRIMARY KEY,
  password_hash VARCHAR(255) NOT NULL,
  failures INT NOT NULL DEFAULT 0 CHECK (failures >= 0),
  locked_until BIGINT NOT NULL DEFAULT 0,
  FOREIGN KEY (student_id) REFERENCES students(student_id)
);

CREATE TABLE IF NOT EXISTS activities (
  student_id VARCHAR(32) NOT NULL,
  position_no INT NOT NULL CHECK (position_no >= 0),
  activity_id VARCHAR(128) NOT NULL,
  activity_type VARCHAR(32) NOT NULL,
  title VARCHAR(200) NOT NULL,
  semester INT CHECK (semester BETWEEN 1 AND 8),
  details LONGTEXT NOT NULL,
  PRIMARY KEY (student_id, activity_id),
  UNIQUE (student_id, position_no),
  FOREIGN KEY (student_id) REFERENCES students(student_id)
);

CREATE TABLE IF NOT EXISTS saved_roadmaps (
  student_id VARCHAR(32) NOT NULL,
  position_no INT NOT NULL CHECK (position_no >= 0),
  plan_id VARCHAR(128) NOT NULL,
  title VARCHAR(200) NOT NULL,
  job_id VARCHAR(100) NOT NULL,
  is_primary BOOLEAN NOT NULL CHECK (is_primary IN (TRUE, FALSE)),
  details LONGTEXT NOT NULL,
  PRIMARY KEY (student_id, plan_id),
  UNIQUE (student_id, position_no),
  FOREIGN KEY (student_id) REFERENCES students(student_id)
);

CREATE TABLE IF NOT EXISTS public_roadmaps (
  roadmap_id VARCHAR(36) PRIMARY KEY,
  owner_student_id VARCHAR(32),
  token_hash VARCHAR(64) NOT NULL,
  withdrawn BOOLEAN NOT NULL DEFAULT FALSE CHECK (withdrawn IN (TRUE, FALSE)),
  created_at VARCHAR(64) NOT NULL,
  item LONGTEXT NOT NULL,
  FOREIGN KEY (owner_student_id) REFERENCES students(student_id)
);
