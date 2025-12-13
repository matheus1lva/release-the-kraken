import { Modal, Spinner } from '../ui';
import { useFileContent } from '../../hooks';
import { CoverageHeader } from './CoverageHeader';
import { CodeTable } from './CodeTable';
import { CodeLegend } from './CodeLegend';

interface CodeViewerProps {
  fileId: string | null;
  fileName: string;
  isOpen: boolean;
  onClose: () => void;
}

export function CodeViewer({ fileId, fileName, isOpen, onClose }: CodeViewerProps) {
  const { data: fileContent, isLoading, error } = useFileContent(fileId, isOpen);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={fileName} size="xl">
      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <Spinner size="lg" />
        </div>
      )}

      {error && (
        <div className="text-center py-12">
          <p className="text-red-400">Failed to load file content</p>
          <p className="text-sm text-slate-500 mt-2">{(error as Error).message}</p>
        </div>
      )}

      {!isLoading && !error && fileContent && (
        <div>
          <CoverageHeader
            coveragePercentage={fileContent.coveragePercentage}
            coveredLines={fileContent.coveredLines}
            totalLines={fileContent.totalLines}
            uncoveredLinesCount={fileContent.uncoveredLines.length}
          />

          <CodeTable content={fileContent.content} coverageMap={fileContent.coverageMap} />

          <CodeLegend
            repositoryName={fileContent.repositoryName}
            filePath={fileContent.filePath}
          />
        </div>
      )}
    </Modal>
  );
}
