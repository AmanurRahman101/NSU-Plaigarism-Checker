export function formatFileSize(bytes: number): string {
  const megabyte = 1024 * 1024;

  if (bytes >= megabyte) {
    return `${(bytes / megabyte).toFixed(1)} MB`;
  }

  return `${(bytes / 1024).toFixed(1)} KB`;
}
