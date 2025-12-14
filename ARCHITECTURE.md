
### Architecture Diagram

```mermaid
flowchart TB
    subgraph Presentation["Presentation Layer"]
        CLI["CLI Commands"]
        API["REST API"]
        Dashboard["React Dashboard"]
    end

    subgraph Application["Application Layer"]
        UC1["AnalyzeRepositoryUseCase"]
        UC2["TriggerImprovementUseCase"]
        UC3["GetJobStatusUseCase"]
        UC4["ListFilesUseCase"]
    end

    subgraph Domain["Domain Layer"]
        subgraph Entities["Entities"]
            Repo["Repository"]
            File["CoverageFile"]
            Job["ImprovementJob"]
        end
        subgraph ValueObjects["Value Objects"]
            Coverage["CoveragePercentage"]
            GitURL["GitHubUrl"]
        end
        subgraph DomainServices["Domain Services"]
            Analyzer["CoverageAnalyzerService"]
        end
        subgraph Ports["Ports (Interfaces)"]
            IRepo["IRepositoryRepository"]
            IFile["ICoverageFileRepository"]
            IJob["IImprovementJobRepository"]
            IAI["IAIProvider"]
        end
    end

    subgraph Infrastructure["Infrastructure Layer"]
        subgraph Database["Database"]
            SQLite["SQLite + TypeORM"]
            RepoRepo["RepositoryRepository"]
            FileRepo["CoverageFileRepository"]
            JobRepo["ImprovementJobRepository"]
        end
        subgraph AI["AI Provider"]
            Claude["ClaudeCLIProvider"]
            Sandbox["EnhancedSandboxService"]
        end
        subgraph GitHub["GitHub Integration"]
            GHService["GitHubService"]
            Octokit["Octokit Client"]
        end
        subgraph Queue["Job Queue"]
            JobQueue["JobQueueService"]
            Processor["JobProcessorService"]
        end
        subgraph TestRunner["Test Runner"]
            Runner["TestRunnerService"]
            C8["c8 Coverage"]
        end
    end

    CLI --> UC1
    CLI --> UC2
    CLI --> UC3
    API --> UC1
    API --> UC2
    API --> UC3
    API --> UC4
    Dashboard --> API

    UC1 --> Repo
    UC1 --> File
    UC2 --> Job
    UC3 --> Job

    Repo --> Coverage
    Repo --> GitURL
    File --> Coverage

    Analyzer --> File

    RepoRepo -.implements.-> IRepo
    FileRepo -.implements.-> IFile
    JobRepo -.implements.-> IJob
    Claude -.implements.-> IAI

    UC1 --> IRepo
    UC1 --> IFile
    UC1 --> GHService
    UC1 --> Runner

    UC2 --> IJob
    UC2 --> JobQueue

    JobQueue --> Processor
    Processor --> Claude
    Processor --> GHService
    Claude --> Sandbox

    GHService --> Octokit
    Runner --> C8
```