from pathlib import Path
import os, runpy, sys, tempfile
# Automated tests must always use a temporary database.
os.environ.pop("NGE_PREVIEW_DB", None)
root = Path(__file__).resolve().parents[1]
source = (root / 'scripts' / 'serve-local.py').read_text(encoding='utf-8-sig')
assert "DB = Path.home() / '.nge-local-lessons.sqlite3'" in source
with tempfile.TemporaryDirectory(prefix='nge-check-') as folder:
    server = Path(folder) / 'server.py'
    server.write_text(source.replace('Path(__file__).resolve().parent',"Path.cwd() / 'scripts'")
                      .replace('DB = Path.home()', 'DB = Path(__file__).parent').replace('class LocalHandler', 'ThreadingHTTPServer.request_queue_size = 128\nclass LocalHandler').replace('8000',str(int(os.getenv('NGE_TEST_PORT', '18794')))), encoding='utf8')
    os.chdir(root)
    sys.argv = ['scripts/serve-local-with-invitations.py', str(server), '--two-students']
    runpy.run_path(sys.argv[0], run_name='__main__')
