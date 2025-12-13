import { useState } from 'react';
import { Modal, Spinner } from '../ui';
import { useRepositoryFiles } from '../../hooks';
import { CodeViewer } from './CodeViewer';
import { FileSummary } from './FileSummary';
import { FileItem } from './FileItem';

interface FileListModalProps {
  repositoryId: string | null;
  repositoryName: string | null;
  isOpen: boolean;
  onClose: () => void;
}

export function FileListModal({
  repositoryId,
  repositoryName,
  isOpen,
  onClose,
}: FileListModalProps) {
  const { data: files = [], isLoading, error } = useRepositoryFiles(repositoryId, isOpen);
  const [selectedFile, setSelectedFile] = useState<{ id: string; path: string } | null>(null);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Coverage Details: ${repositoryName || 'Repository'}`}
      size="xl"
    >
      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <Spinner size="lg" />
        </div>
      )}

      {error && (
        <div className="text-center py-12">
          <p className="text-red-400">Failed to load files</p>
          <p className="text-sm text-slate-500 mt-2">{(error as Error).message}</p>
        </div>
      )}

      {!isLoading && !error && files.length === 0 && (
        <div className="text-center py-12 text-slate-400">No files found</div>
      )}

      {!isLoading && !error && files.length > 0 && (
        <div className="space-y-4">
          <FileSummary files={files} />

          <div className="space-y-2">
            {files
              .sort((a, b) => a.coveragePercentage - b.coveragePercentage)
              .map((file) => (
                <FileItem
                  key={file.id}
                  file={file}
                  onClick={() => setSelectedFile({ id: file.id, path: file.filePath })}
                />
              ))}
          </div>
        </div>
      )}

      {selectedFile && (
        <CodeViewer
          fileId={selectedFile.id}
          fileName={selectedFile.path}
          isOpen={!!selectedFile}
          onClose={() => setSelectedFile(null)}
        />
      )}
    </Modal>
  );
}
