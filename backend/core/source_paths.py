import re

_DRIVE_PATH_RE = re.compile(r"^[A-Za-z]:[\\/]")
_PDF_EXT_RE = re.compile(r"\.pdf$", re.IGNORECASE)


def _is_absolute_path(path: str) -> bool:
    return (
        path.startswith("/")
        or path.startswith("\\")
        or path.startswith("//")
        or bool(_DRIVE_PATH_RE.match(path))
    )


def _basename(path: str) -> str:
    normalized = path.replace("\\", "/")
    return normalized.rsplit("/", 1)[-1]


def _normalize_segments(raw_path: str, *, forbid_parent: bool) -> list[str]:
    candidate = str(raw_path or "").replace("\x00", "").strip()
    if candidate.lower().startswith("file://"):
        candidate = candidate[7:]

    candidate = candidate.replace("\\", "/")

    # Absolute paths should never leak host directory layout into stored metadata.
    if _is_absolute_path(candidate):
        candidate = _basename(candidate)

    candidate = candidate.lstrip("/")

    segments: list[str] = []
    for part in candidate.split("/"):
        token = part.strip()
        if not token or token == ".":
            continue
        if token == "..":
            if forbid_parent:
                raise ValueError("Invalid path: '..' segments are not allowed.")
            if segments:
                segments.pop()
            continue
        segments.append(token)
    return segments


def normalize_source_path(raw_path: str) -> str:
    """Normalize metadata source paths for stable UI/filter usage."""
    segments = _normalize_segments(raw_path, forbid_parent=False)
    if not segments:
        return "Unknown"
    return "/".join(segments)


def normalize_upload_path(raw_path: str) -> str:
    """Normalize client-provided upload paths and enforce safety."""
    segments = _normalize_segments(raw_path, forbid_parent=True)
    if not segments:
        raise ValueError("Invalid path: empty file name.")

    normalized = "/".join(segments)
    if not _PDF_EXT_RE.search(segments[-1]):
        raise ValueError("Only PDF files are accepted.")

    return normalized


def display_source_file(raw_source: str) -> str:
    """Return the normalized display path shown in reports and UI."""
    return normalize_source_path(raw_source)
