"""Exercise the production client's drift and routing checks without running foundation jobs."""

import importlib.util
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.dont_write_bytecode = True
source = Path(__file__).with_name('check-skills.py')
specification = importlib.util.spec_from_file_location('agent_configuration_owner', source)
owner = importlib.util.module_from_spec(specification)
specification.loader.exec_module(owner)


def write_project(directory):
    local = {'command': 'yarn', 'args': ['exec', 'mosaik-mcp']}
    configurations = {
        '.vscode/mcp.json': {'servers': {'mosaik': {'type': 'stdio', **local, 'cwd': '${workspaceFolder}'}}},
        '.mcp.json': {'mcpServers': {'mosaik': {'type': 'stdio', **local}}},
        '.github/mcp.json': {'mcpServers': {'mosaik': {'type': 'stdio', **local, 'tools': ['*']}}},
        '.cursor/mcp.json': {'mcpServers': {'mosaik': dict(local)}},
        '.gemini/settings.json': {'context': {'fileName': ['AGENTS.md', 'GEMINI.md']}, 'mcpServers': {'mosaik': {**local, 'cwd': '.', 'timeout': 60000}}},
        'opencode.json': {'mcp': {'mosaik': {'type': 'local', 'command': ['yarn', 'exec', 'mosaik-mcp'], 'enabled': True, 'timeout': 30000}}},
    }
    for relative, configuration in configurations.items():
        path = directory / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(configuration), encoding='utf-8')
    path = directory / '.codex/config.toml'
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text('[mcp_servers.mosaik]\ncommand = "yarn"\nargs = ["exec", "mosaik-mcp"]\ncwd = "."\nstartup_timeout_sec = 30\ntool_timeout_sec = 60\n', encoding='utf-8')


class ClientDrift(unittest.TestCase):
    def test_accepts_all_seven_client_shapes_and_unrelated_servers(self):
        with tempfile.TemporaryDirectory() as temporary:
            directory = Path(temporary)
            write_project(directory)
            for relative, field in [('.vscode/mcp.json', 'servers'), ('.mcp.json', 'mcpServers'), ('opencode.json', 'mcp')]:
                path = directory / relative
                value = json.loads(path.read_text())
                value[field]['unrelated'] = {'url': 'https://example.invalid/mcp'}
                path.write_text(json.dumps(value))
            owner.validate_mcp_clients(directory)

    def test_missing_client_is_an_actionable_failure(self):
        with tempfile.TemporaryDirectory() as temporary:
            directory = Path(temporary)
            write_project(directory)
            (directory / '.mcp.json').unlink()
            with self.assertRaisesRegex(ValueError, r'\.mcp.json'):
                owner.validate_mcp_clients(directory)

    def test_rejects_http_download_and_legacy_alias_drift(self):
        for replacement in [
            {'type': 'http', 'url': 'https://example.invalid/mcp'},
            {'type': 'stdio', 'command': 'yarn', 'args': ['dlx', '@pixel-brewery/mosaik-mcp']},
        ]:
            with self.subTest(replacement=replacement), tempfile.TemporaryDirectory() as temporary:
                directory = Path(temporary)
                write_project(directory)
                path = directory / '.mcp.json'
                path.write_text(json.dumps({'mcpServers': {'mosaik': replacement}}))
                with self.assertRaisesRegex(ValueError, r'\.mcp.json'):
                    owner.validate_mcp_clients(directory)
        with tempfile.TemporaryDirectory() as temporary:
            directory = Path(temporary)
            write_project(directory)
            path = directory / '.cursor/mcp.json'
            value = json.loads(path.read_text())
            value['mcpServers']['mosaik-offline'] = dict(value['mcpServers']['mosaik'])
            path.write_text(json.dumps(value))
            with self.assertRaisesRegex(ValueError, r'\.cursor/mcp.json'):
                owner.validate_mcp_clients(directory)

    def test_preserves_client_specific_contracts(self):
        for relative, field, key, value in [
            ('.vscode/mcp.json', 'servers', 'cwd', '.'),
            ('.github/mcp.json', 'mcpServers', 'tools', []),
            ('opencode.json', 'mcp', 'enabled', False),
        ]:
            with self.subTest(relative=relative), tempfile.TemporaryDirectory() as temporary:
                directory = Path(temporary)
                write_project(directory)
                path = directory / relative
                configuration = json.loads(path.read_text())
                configuration[field]['mosaik'][key] = value
                path.write_text(json.dumps(configuration))
                with self.assertRaises(ValueError):
                    owner.validate_mcp_clients(directory)

    def test_gemini_must_load_project_instructions(self):
        with tempfile.TemporaryDirectory() as temporary:
            directory = Path(temporary)
            write_project(directory)
            path = directory / '.gemini/settings.json'
            value = json.loads(path.read_text())
            value['context']['fileName'] = ['OTHER.md']
            path.write_text(json.dumps(value))
            with self.assertRaisesRegex(ValueError, 'AGENTS.md'):
                owner.validate_mcp_clients(directory)

    def test_rejects_codex_command_directory_and_connection_drift(self):
        for old, new in [
            ('command = "yarn"', 'command = "node"'),
            ('cwd = "."', 'cwd = "other"'),
            ('tool_timeout_sec = 60', 'tool_timeout_sec = 5'),
            ('[mcp_servers.mosaik]', '[mcp_servers.mosaik]\nurl = "https://example.invalid/mcp"'),
            ('[mcp_servers.mosaik]', '[mcp_servers.mosaik]\nenabled = false'),
            ('', '[mcp_servers."mosaik-offline"]\ncommand = "node"\n'),
        ]:
            with self.subTest(new=new), tempfile.TemporaryDirectory() as temporary:
                directory = Path(temporary)
                write_project(directory)
                path = directory / '.codex/config.toml'
                original = path.read_text()
                path.write_text(original.replace(old, new) if old else original + new)
                with self.assertRaisesRegex(ValueError, r'\.codex/config.toml'):
                    owner.validate_mcp_clients(directory)

    def test_invalid_json_shape_reports_its_owner(self):
        with tempfile.TemporaryDirectory() as temporary:
            directory = Path(temporary)
            write_project(directory)
            (directory / '.cursor/mcp.json').write_text('[]')
            with self.assertRaisesRegex(ValueError, r'\.cursor/mcp.json'):
                owner.validate_mcp_clients(directory)


if __name__ == '__main__':
    unittest.main()
