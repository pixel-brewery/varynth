"""Verify all three pinned Pixel Brewery foundations without changing them."""
from pathlib import Path
import importlib.util
import json
import re
import subprocess
import sys

sys.dont_write_bytecode = True


def validate_mcp_clients(directory: Path) -> None:
    """Check seven authored client definitions against the installed catalog contract."""
    local = {'command': 'yarn', 'args': ['exec', 'mosaik-mcp']}
    definitions = {
        '.vscode/mcp.json': ('servers', {'type': 'stdio', **local, 'cwd': '${workspaceFolder}'}),
        '.mcp.json': ('mcpServers', {'type': 'stdio', **local}),
        '.github/mcp.json': ('mcpServers', {'type': 'stdio', **local, 'tools': ['*']}),
        '.cursor/mcp.json': ('mcpServers', dict(local)),
        '.gemini/settings.json': ('mcpServers', {**local, 'cwd': '.', 'timeout': 60000}),
        'opencode.json': ('mcp', {
            'type': 'local', 'command': ['yarn', 'exec', 'mosaik-mcp'],
            'enabled': True, 'timeout': 30000,
        }),
    }
    for relative, (field, expected) in definitions.items():
        try:
            configuration = json.loads((directory / relative).read_text(encoding='utf-8'))
        except (OSError, ValueError) as error:
            raise ValueError(f'{relative}: cannot read the Mosaik client configuration: {error}') from error
        if not isinstance(configuration, dict):
            raise ValueError(f'{relative}: client configuration must be a JSON object.')
        servers = configuration.get(field)
        if not isinstance(servers, dict) or servers.get('mosaik') != expected or 'mosaik-offline' in servers:
            raise ValueError(f'{relative}: expected one installed mosaik stdio connection; repair drift from .vscode/mcp.json.')
        if relative == '.gemini/settings.json':
            context = configuration.get('context', {})
            files = context.get('fileName', []) if isinstance(context, dict) else []
            if not isinstance(files, list) or 'AGENTS.md' not in files:
                raise ValueError(f'{relative}: Gemini must load AGENTS.md for the local Designer rules.')

    configuration = (directory / '.codex/config.toml').read_text(encoding='utf-8')
    sections = list(re.finditer(r'^\[mcp_servers\.(?:mosaik|"mosaik")\][ \t]*\r?\n(.*?)(?=^\[|\Z)', configuration, re.M | re.S))
    if len(sections) != 1:
        raise ValueError('.codex/config.toml: expected exactly one installed mosaik stdio connection.')
    section = sections[0]
    for key, expected in [('command', 'yarn'), ('args', ['exec', 'mosaik-mcp']), ('cwd', '.'), ('startup_timeout_sec', 30), ('tool_timeout_sec', 60)]:
        pattern = r'\[[^\]]*\]' if isinstance(expected, list) else r'"[^"\n]*"' if isinstance(expected, str) else r'\d+'
        value = re.search(rf'^{key}[ \t]*=[ \t]*({pattern})', section[1], re.M | re.S)
        if not value or json.loads(value[1]) != expected:
            raise ValueError(f'.codex/config.toml: mosaik {key} does not match the installed catalog contract.')
    if (
        re.search(r'^url[ \t]*=', section[1], re.M)
        or re.search(r'^enabled[ \t]*=[ \t]*false', section[1], re.M)
        or re.search(r'^\[mcp_servers\.(?:"mosaik-offline"|mosaik-offline)\]', configuration, re.M)
    ):
        raise ValueError('.codex/config.toml: use only the enabled installed mosaik connection, without HTTP or a legacy alias.')


def main() -> None:
    root = Path(__file__).resolve().parents[2]
    validator = root / '.agents/skills/architect/scripts/check_inheritance.py'
    subprocess.run([sys.executable, str(validator), '--root', str(root), '--derived', 'varynth-architect'], check=True)
    spec = importlib.util.spec_from_file_location('pinned_architect_validator', validator)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    lock = json.loads((root / 'skills-lock.json').read_text())
    for name in ('architect', 'designer', 'technical-writer'):
        entry = lock['skills'][name]
        if (entry['source'] != 'pixel-brewery/skills'
                or entry['skillPath'] != f'skills/{name}/SKILL.md'
                or not re.fullmatch(r'[0-9a-f]{40}', entry['ref'])
                or module.folder_hash(root / '.agents/skills' / name) != entry['computedHash']):
            raise SystemExit(f'{name}: the installed source does not match its immutable lock entry.')
    print('Architect, Designer and Technical Writer match their pinned Skills CLI hashes.')

    validate_mcp_clients(root)
    print('Verified seven project clients use the installed mosaik catalog.')


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError) as error:
        raise SystemExit(str(error)) from error
