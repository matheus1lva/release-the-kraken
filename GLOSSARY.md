# Domain Glossary

This document defines the key domain concepts and terminology used in the **TS Coverage Improver** project, following Domain-Driven Design (DDD) principles.

---

## Core Domain Concepts

### Repository (Entity)
**Ubiquitous Language:** `Repository`  
**Layer:** Domain  
**Type:** Entity (Aggregate Root)

A GitHub repository that can be analyzed for test coverage.

**Properties:**
- `id` (string) - Unique identifier (generated from owner/name)
- `owner` (string) - GitHub repository owner (user or organization)
- `name` (string) - Repository name
- `url` (GitHubUrl) - GitHub repository URL (Value Object)
- `defaultBranch` (string) - Default branch name (e.g., "main", "master")
- `analyzedAt` (Date) - Timestamp of last coverage analysis

**Business Rules:**
- Repository ID must be unique
- URL must be a valid GitHub repository URL
- Repository must have a default branch
- Owner and name cannot be empty

**Key Methods:**
- `fromUrl(url: string)` - Factory method to create repository from GitHub URL
- `isValidForAnalysis()` - Checks if repository can be analyzed
- `getFullName()` - Returns "owner/name" format
- `generateId()` - Generates unique ID from owner and name

---

### CoverageFile (Entity)
**Ubiquitous Language:** `Coverage File`  
**Layer:** Domain  
**Type:** Entity

Represents a single source file with its test coverage data.

**Properties:**
- `id` (string) - Unique identifier
- `repositoryId` (string) - Reference to parent Repository
- `filePath` (string) - Relative path within repository (e.g., "src/calculator.ts")
- `coveragePercentage` (CoveragePercentage) - Coverage percentage (Value Object)
- `uncoveredLines` (number[]) - Line numbers without test coverage
- `totalLines` (number) - Total executable lines
- `coveredLines` (number) - Number of covered lines

**Business Rules:**
- File path must be a TypeScript file (`.ts` extension)
- Coverage percentage must be between 0 and 100
- Uncovered lines must exist in the file
- Must exclude test files (`.spec.ts`, `.test.ts`)

**Key Methods:**
- `needsImprovement(threshold: number = 80)` - Returns true if coverage < threshold
- `getCoverageGap(threshold: number = 80)` - Calculates percentage points to reach threshold
- `getCoverageStatus()` - Returns coverage status: "excellent", "good", "fair", "poor"
- `isTypeScriptFile()` - Validates file is TypeScript and not a test file

---

### ImprovementJob (Entity)
**Ubiquitous Language:** `Improvement Job`  
**Layer:** Domain  
**Type:** Entity (Aggregate Root)

Represents a background job that generates tests for multiple low-coverage files and creates a pull request.

**Properties:**
- `id` (string) - Unique job identifier (UUID)
- `status` (JobStatus) - Current job state (PENDING, RUNNING, COMPLETED, FAILED)
- `repositoryId` (string) - Reference to Repository
- `fileIds` (string[]) - List of CoverageFile IDs to improve
- `totalFiles` (number) - Total number of files to process
- `processedFiles` (number) - Number of files processed so far
- `progress` (number) - Progress percentage (0-100)
- `prUrl` (string) - GitHub Pull Request URL (when completed)
- `error` (string) - Error message (when failed)
- `createdAt` (Date) - Job creation timestamp
- `startedAt` (Date) - Job start timestamp
- `completedAt` (Date) - Job completion timestamp

**Business Rules:**
- Status must follow valid state transitions: PENDING → RUNNING → (COMPLETED | FAILED)
- Progress must be between 0 and 100
- Only FAILED jobs can be retried
- Only RUNNING jobs can be marked as completed
- Completed jobs cannot transition to other states

**State Transitions:**
```
PENDING ──markAsRunning()──> RUNNING ──markAsCompleted()──> COMPLETED
                               │
                               └──markAsFailed()──> FAILED
```

**Key Methods:**
- `markAsRunning()` - Transitions from PENDING to RUNNING
- `markFileProcessed()` - Increments processed count and updates progress
- `updateProgress(percentage: number)` - Updates job progress
- `markAsCompleted(prUrl: string)` - Marks job as complete with PR URL
- `markAsFailed(error: string)` - Marks job as failed with error message
- `isTerminal()` - Returns true if job is in final state (COMPLETED or FAILED)
- `canRetry()` - Returns true if job can be retried (FAILED state)
- `getDuration()` - Returns execution time in milliseconds

---

## Value Objects

### CoveragePercentage (Value Object)
**Ubiquitous Language:** `Coverage Percentage`  
**Layer:** Domain  
**Type:** Value Object

Represents a test coverage percentage with validation and domain logic.

**Properties:**
- `value` (number) - Coverage percentage (0-100)

**Characteristics:**
- Immutable
- Self-validating (must be 0-100)
- Value equality (two instances with same value are equal)

**Business Rules:**
- Must be between 0 and 100 (inclusive)
- Precision: up to 2 decimal places

**Key Methods:**
- `needsImprovement(threshold: number = 80)` - Returns true if below threshold
- `getStatus()` - Returns descriptive status: "excellent" (≥90), "good" (≥80), "fair" (≥60), "poor" (<60)
- `equals(other: CoveragePercentage)` - Value equality comparison
- `toFixed(decimals: number)` - Formats to string with specified precision

**Factory Methods:**
- `fromRatio(covered: number, total: number)` - Creates from ratio (e.g., 75/100 = 75%)

---

### GitHubUrl (Value Object)
**Ubiquitous Language:** `GitHub URL`  
**Layer:** Domain  
**Type:** Value Object

Represents a validated GitHub repository URL with parsing capabilities.

**Properties:**
- `value` (string) - Full GitHub URL
- `owner` (string) - Repository owner
- `repo` (string) - Repository name

**Characteristics:**
- Immutable
- Self-validating (must be valid GitHub URL format)
- Value equality

**Supported Formats:**
- HTTPS: `https://github.com/owner/repo`
- HTTPS with .git: `https://github.com/owner/repo.git`
- SSH: `git@github.com:owner/repo.git`

**Business Rules:**
- Must match GitHub URL pattern
- Owner and repository name must be non-empty
- URL must be parseable

**Key Methods:**
- `getCloneUrl(token?: string)` - Returns URL for git clone (with optional token)
- `getSshUrl()` - Returns SSH clone URL
- `getApiUrl()` - Returns GitHub API URL
- `equals(other: GitHubUrl)` - Value equality comparison

---

## Domain Services

### CoverageAnalyzerService (Domain Service)
**Ubiquitous Language:** `Coverage Analyzer`  
**Layer:** Domain  
**Type:** Domain Service (Stateless)

Pure business logic for analyzing coverage data and prioritizing files for improvement.

**Responsibilities:**
- Identify files needing improvement based on threshold
- Calculate improvement priority based on coverage gap and file size
- Group files by coverage status

**Key Methods:**
- `identifyFilesNeedingImprovement(files: CoverageFile[], threshold: number)` - Filters and sorts files below threshold by priority
- `calculatePriority(file: CoverageFile)` - Calculates improvement priority score
- `groupByStatus(files: CoverageFile[])` - Groups files by coverage status (excellent, good, fair, poor)

**Business Logic:**
Priority calculation considers:
- Coverage gap (how far below threshold)
- File size (uncovered lines count)
- Current coverage percentage

---

## Enums

### JobStatus (Enum)
**Ubiquitous Language:** `Job Status`  
**Layer:** Domain  
**Type:** Enum

Represents the lifecycle states of an ImprovementJob.

**Values:**
- `PENDING` - Job created, waiting to be processed
- `RUNNING` - Job is currently executing
- `COMPLETED` - Job finished successfully with PR created
- `FAILED` - Job failed with error

---

## Ports (Interfaces)

Ports define contracts between the Domain layer and Infrastructure layer, following Hexagonal Architecture.

### IAIProvider (Port)
**Layer:** Domain  
**Purpose:** Abstract AI test generation

**Methods:**
- `generateTests(sourceFilePath: string, uncoveredLines: number[])` - Generate tests for a file

**Implementations:** 
- `ClaudeCLIProvider` (Infrastructure layer)

---

### IRepositoryRepository (Port)
**Layer:** Domain  
**Purpose:** Abstract persistence for Repository entities

**Methods:**
- `save(repository: Repository)` - Persist repository
- `findById(id: string)` - Find repository by ID
- `findByUrl(url: string)` - Find repository by URL
- `findAll()` - List all repositories
- `delete(id: string)` - Remove repository

**Implementations:**
- `RepositoryRepository` (Infrastructure layer - TypeORM)

---

### ICoverageFileRepository (Port)
**Layer:** Domain  
**Purpose:** Abstract persistence for CoverageFile entities

**Methods:**
- `save(file: CoverageFile)` - Persist coverage file
- `findById(id: string)` - Find file by ID
- `findByRepositoryId(repositoryId: string)` - Find all files in repository
- `findBelowThreshold(repositoryId: string, threshold: number)` - Find low-coverage files
- `delete(id: string)` - Remove file

**Implementations:**
- `CoverageFileRepository` (Infrastructure layer - TypeORM)

---

### IImprovementJobRepository (Port)
**Layer:** Domain  
**Purpose:** Abstract persistence for ImprovementJob entities

**Methods:**
- `save(job: ImprovementJob)` - Persist job
- `findById(id: string)` - Find job by ID
- `findByRepositoryId(repositoryId: string)` - Find all jobs for repository
- `findLatestByRepositoryId(repositoryId: string)` - Find most recent job for repository
- `findAll()` - List all jobs
- `findPending()` - Find jobs in PENDING state
- `findRunning()` - Find jobs in RUNNING state

**Implementations:**
- `ImprovementJobRepository` (Infrastructure layer - TypeORM)

---

## Application Layer Concepts

### Use Cases
**Pattern:** Command pattern  
**Purpose:** Orchestrate domain logic and infrastructure services

Key Use Cases:
- **AnalyzeRepositoryUseCase** - Clone repo, run tests, parse coverage, save results
- **TriggerImprovementUseCase** - Create improvement job for low-coverage files
- **GetJobStatusUseCase** - Retrieve current job status
- **ListJobsUseCase** - List all improvement jobs
- **ListLowCoverageFilesUseCase** - List files needing improvement

---

## Infrastructure Layer Concepts

### Package Manager (Infrastructure Concept)
**Type:** Detected value

Supported package managers:
- `npm` - Detected by `package-lock.json`
- `yarn` - Detected by `yarn.lock`
- `pnpm` - Detected by `pnpm-lock.yaml`

### Coverage Threshold (Business Rule)
**Default Value:** 80%  
**Meaning:** Files with coverage below 80% are considered "needing improvement"

**Rationale:** Industry standard for good test coverage. Balances thoroughness with practicality.

---

## Workflow Terminology

### Coverage Analysis Workflow
1. **Clone** - Download repository to temporary directory
2. **Install** - Install dependencies (`npm install --ignore-scripts`)
3. **Execute Tests** - Run test suite with c8 coverage
4. **Parse Coverage** - Extract coverage data from `coverage-final.json`
5. **Filter** - Keep only TypeScript files, exclude test files
6. **Persist** - Save Repository and CoverageFile entities to database

### Test Generation Workflow
1. **Queue** - Create ImprovementJob in PENDING state
2. **Process** - Background worker picks up job
3. **Clone** - Clone repository to isolated workspace
4. **Generate** - For each file, call AI to generate tests
5. **Write** - Write generated test files to repository
6. **Commit** - Create branch, commit changes
7. **Push** - Push branch to GitHub
8. **PR** - Create Pull Request via GitHub API
9. **Cleanup** - Delete temporary workspace

---

## Security Terminology

### Sandbox
Isolated execution environment with restricted filesystem and network access.

### RAM Disk
In-memory filesystem for temporary files (faster, more secure than disk).

### Token Isolation
Security practice of keeping sensitive tokens (GitHub, Anthropic) in memory only, never persisting to disk.

### Repository Serialization
Business rule: Only one improvement job can run per repository at a time, preventing race conditions.

---

## Metrics & Observability

### Job Progress Stages
- 0-5%: Job initialization
- 5-10%: Repository cloned
- 10-90%: Files processed (proportional)
- 90-95%: Changes pushed
- 95-100%: PR created

### Coverage Status Levels
- **Excellent**: ≥90% coverage
- **Good**: 80-89% coverage  
- **Fair**: 60-79% coverage
- **Poor**: <60% coverage
