"""Write a stage's files so that any path which exists is complete.

A worker marks its stage done in Postgres, which survives a power cut; its
files sat in the page cache, which does not, and rows were left marked done
over truncated audio. Write to a temporary name, fsync, rename into place,
fsync the directory - and only then let the caller commit."""
import contextlib
import os


def _fsync(path):
    fd = os.open(path, os.O_RDONLY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def replace(tmp, final):
    """Make `tmp` durable, then move it onto `final` in one step."""
    _fsync(tmp)
    os.replace(tmp, final)
    _fsync(os.path.dirname(os.path.abspath(final)))


@contextlib.contextmanager
def open_atomic(path, mode="w", **kw):
    """`open(path, mode)` that leaves all of the file or none of it."""
    tmp = path + ".tmp"
    try:
        with open(tmp, mode, **kw) as f:
            yield f
            f.flush()
            os.fsync(f.fileno())
    except BaseException:
        with contextlib.suppress(FileNotFoundError):
            os.remove(tmp)
        raise
    os.replace(tmp, path)
    _fsync(os.path.dirname(os.path.abspath(path)))
