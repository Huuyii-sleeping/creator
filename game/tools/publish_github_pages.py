"""Publish an existing Cocos Web build to a separate gh-pages branch.

Checks/stages only by default. Pass --publish to commit and push the build.
The source branch and its files stay intact. Requires git, gh and a public repo.
"""
from pathlib import Path
import argparse
import json
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2]
BUILD = ROOT / 'game/build/web-desktop'
REPO = 'Huuyii-sleeping/creator'
REMOTE = 'https://github.com/' + REPO + '.git'
BRANCH = 'gh-pages'


def run(args, cwd=ROOT, capture=False):
    return subprocess.run(args, cwd=cwd, check=True, text=True,
                          stdout=subprocess.PIPE if capture else None).stdout


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--publish', action='store_true')
    args = parser.parse_args()
    if not (BUILD / 'index.html').is_file():
        raise SystemExit('先使用 Cocos Creator 构建 web-desktop。')
    files = [p for p in BUILD.rglob('*') if p.is_file()]
    if any(p.stat().st_size >= 100 * 1024 * 1024 for p in files):
        raise SystemExit('构建包含超过 GitHub 单文件限制的文件。')
    total = sum(p.stat().st_size for p in files)
    if total >= 1024 ** 3:
        raise SystemExit('构建超过 GitHub Pages 1 GiB 站点限制。')
    print(f'Web 构建：{len(files)} 个文件，{total / 1024**2:.1f} MiB', flush=True)
    if not args.publish:
        print('检查通过；添加 --publish 发布当前已构建版本。')
        return
    info = json.loads(run(['gh', 'api', 'repos/' + REPO], capture=True))
    if info['private']:
        raise SystemExit('发布仓库仍为私有，请先在 GitHub 确认公开范围。')
    source_commit = run(['git', 'rev-parse', 'HEAD'], capture=True).strip()
    exists = bool(run(['git', 'ls-remote', REMOTE, 'refs/heads/' + BRANCH], capture=True).strip())
    with tempfile.TemporaryDirectory(prefix='campus-pages-') as directory:
        stage = Path(directory) / 'site'
        if exists:
            run(['git', 'clone', '--single-branch', '--branch', BRANCH, '--depth', '1', REMOTE, str(stage)])
            for path in stage.iterdir():
                if path.name == '.git':
                    continue
                if path.is_dir() and not path.is_symlink():
                    shutil.rmtree(path)
                else:
                    path.unlink()
        else:
            stage.mkdir()
            run(['git', 'init', '-b', BRANCH], cwd=stage)
            run(['git', 'remote', 'add', 'origin', REMOTE], cwd=stage)
        shutil.copytree(BUILD, stage, dirs_exist_ok=True)
        (stage / '.nojekyll').write_text('')
        (stage / 'release.json').write_text(json.dumps({
            'sourceCommit': source_commit,
            'engine': 'Cocos Creator 3.8.8',
            'files': len(files), 'bytes': total,
        }, indent=2) + '\n')
        run(['git', 'add', '--all'], cwd=stage)
        if run(['git', 'status', '--porcelain'], cwd=stage, capture=True).strip():
            run(['git', 'commit', '-m', 'deploy: campus web build from ' + source_commit[:12]], cwd=stage)
            run(['git', 'push', 'origin', BRANCH], cwd=stage)
        else:
            print('发布文件无变化。')
    print('已推送网页分支，等待 GitHub Pages 发布：https://huuyii-sleeping.github.io/creator/')


if __name__ == '__main__':
    main()
