import assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { env } from 'process';
import * as vscode from 'vscode';
import { Commands } from '../../src/commands';
import * as java from '../../src/javaServerStarter';
import * as plugin from '../../src/plugin';
import * as requirements from '../../src/requirements';
import { escapeSnippetLiterals } from '../../src/extension';

suite('Java Language Extension - Standard', () => {

	test('Extension should be present', () => {
		assert.ok(vscode.extensions.getExtension('redhat.java'));
	});

	test('should activate', async function () {
		this.timeout(60000 * 2);
		const ext = vscode.extensions.getExtension('redhat.java');
		while (true) {
			await new Promise(resolve => {
				setTimeout(resolve, 5000);
			});
			if (ext.isActive) {
				break;
			}
		}
	});

	test('should return api after activation', function () {
		return vscode.extensions.getExtension('redhat.java').activate().then((api) => {
			assert.ok(!!api);
		});
	});

	test('should register all java commands', () => {
		if (env['SKIP_COMMANDS_TEST'] === 'true') {
			console.log('Skipping "should register all java commands"');
			return;
		}

		return vscode.commands.getCommands(true).then((commands) =>
		{
			const JAVA_COMMANDS = [
				Commands.ADD_TO_SOURCEPATH,
				Commands.ADD_TO_SOURCEPATH_CMD,
				Commands.APPLY_REFACTORING_COMMAND,
				Commands.APPLY_WORKSPACE_EDIT,
				Commands.BUILD_PROJECT,
				Commands.CHOOSE_IMPORTS,
				Commands.CLEAN_SHARED_INDEXES,
				Commands.CLEAN_WORKSPACE,
				Commands.CLIPBOARD_ONPASTE,
				Commands.COMPILE_WORKSPACE,
				Commands.CONFIGURATION_UPDATE,
				"java.action.configureFavoriteStaticMembers",
				Commands.MANUAL_CLEANUP,
				Commands.CREATE_MODULE_INFO,
				Commands.CREATE_MODULE_INFO_COMMAND,
				Commands.EXECUTE_WORKSPACE_COMMAND,
				Commands.GENERATE_ACCESSORS_PROMPT,
				Commands.GENERATE_CONSTRUCTORS_PROMPT,
				Commands.GENERATE_DELEGATE_METHODS_PROMPT,
				Commands.GENERATE_TOSTRING_PROMPT,
				Commands.GET_CLASSPATHS,
				"java.project.updateClassPaths",
				"java.project.updateJdk",
				"java.vm.getAllInstalls",
				Commands.GET_PROJECT_SETTINGS,
				"java.project.updateSettings",
				Commands.GET_ALL_JAVA_PROJECTS,
				Commands.HANDLE_PASTE_EVENT,
				Commands.HASHCODE_EQUALS_PROMPT,
				Commands.IGNORE_INCOMPLETE_CLASSPATH,
				Commands.IGNORE_INCOMPLETE_CLASSPATH_HELP,
				Commands.IMPORT_PROJECTS,
				Commands.IMPORT_PROJECTS_CMD,
				Commands.CHANGE_IMPORTED_PROJECTS,
				Commands.IS_TEST_FILE,
				Commands.LIST_SOURCEPATHS,
				Commands.LIST_SOURCEPATHS_CMD,
				Commands.NAVIGATE_TO_SUPER_IMPLEMENTATION_COMMAND,
				Commands.NULL_ANALYSIS_SET_MODE,
				Commands.OPEN_CLIENT_LOG,
				Commands.OPEN_FORMATTER,
				Commands.OPEN_JSON_SETTINGS,
				Commands.OPEN_FILE,
				Commands.OPEN_LOGS,
				Commands.OPEN_OUTPUT,
				Commands.OPEN_SERVER_LOG,
				Commands.OPEN_SERVER_STDOUT_LOG,
				Commands.OPEN_SERVER_STDERR_LOG,
				"java.navigate.openTypeHierarchy",
				Commands.ORGANIZE_IMPORTS,
				Commands.ORGANIZE_IMPORTS_SILENTLY,
				Commands.OVERRIDE_METHODS_PROMPT,
				Commands.PROJECT_CONFIGURATION_STATUS,
				Commands.REFRESH_BUNDLES,
				"java.project.refreshDiagnostics",
				Commands.REMOVE_FROM_SOURCEPATH,
				Commands.REMOVE_FROM_SOURCEPATH_CMD,
				Commands.RENAME_COMMAND,
				"java.project.resolveStackTraceLocation",
				"java.navigate.resolveTypeHierarchy",
				Commands.RESOLVE_WORKSPACE_SYMBOL,
				Commands.RUNTIME_VALIDATION_OPEN,
				Commands.RESTART_LANGUAGE_SERVER,
				Commands.SHOW_JAVA_IMPLEMENTATIONS,
				Commands.SHOW_JAVA_REFERENCES,
				Commands.SHOW_SERVER_TASK_STATUS,
				Commands.SWITCH_SERVER_MODE,
				"java.edit.stringFormatting",
				"java.completion.onDidSelect",
				"java.decompile",
				"java.protobuf.generateSources",
				Commands.SHOW_EXTEND_OUTLINE,
				Commands.UPGRADE_GRADLE_WRAPPER,
				Commands.UPGRADE_GRADLE_WRAPPER_CMD,
				Commands.UPDATE_SOURCE_ATTACHMENT,
				Commands.UPDATE_SOURCE_ATTACHMENT_CMD,
				Commands.SMARTSEMICOLON_DETECTION,
				Commands.RESOLVE_SOURCE_ATTACHMENT,
				Commands.FILESEXPLORER_ONPASTE,
				Commands.RESOLVE_PASTED_TEXT,
				Commands.CHANGE_JAVA_SEARCH_SCOPE,
				Commands.COPY_FULLY_QUALIFIED_NAME,
				Commands.GET_FULLY_QUALIFIED_NAME,
				Commands.GET_TROUBLESHOOTING_INFO,
				Commands.OPEN_JAVA_DASHBOARD,
				Commands.ADD_JAVA_RUNTIME
			].sort();
			const foundJavaCommands = commands.filter((value) => {
				return JAVA_COMMANDS.indexOf(value)>=0 || value.startsWith('java.');
			}).sort();
			assert.deepEqual(foundJavaCommands, JAVA_COMMANDS, `Some Java commands are not registered properly or a new command is not added to the test.\nActual: ${foundJavaCommands}\nExpected: ${JAVA_COMMANDS}`);
		});
	});

	test('should parse VM arguments', () => {
		const userArgs = '-Xmx512m -noverify   -Dfoo=\"something with blank\"  ';
		const vmArgs = ['-noverify', 'foo'];

		java.parseVMargs(vmArgs, userArgs);

		assert.equal(5, vmArgs.length);
		assert.equal('-noverify', vmArgs[0]);
		assert.equal('foo', vmArgs[1]);
		assert.equal('-Xmx512m', vmArgs[2]);
		assert.equal('-Dfoo=something with blank', vmArgs[4]);
	});

	test('should parse VM arguments with spaces', () => {
		const userArgs = '-javaagent:"C:\\Program Files\\Java\\lombok.jar" -Xbootclasspath/a:"C:\\Program Files\\Java\\lombok.jar" -Dfoo="Some \\"crazy\\" stuff"';
		const vmArgs = [];

		java.parseVMargs(vmArgs, userArgs);

		assert.equal(vmArgs.length, 3);
		assert.equal(vmArgs[0], '-javaagent:C:\\Program Files\\Java\\lombok.jar');
		assert.equal(vmArgs[1], '-Xbootclasspath/a:C:\\Program Files\\Java\\lombok.jar');
		assert.equal(vmArgs[2], '-Dfoo=Some "crazy" stuff');
	});

	test('should collect build file pattenrs extensions', () => {
		const packageJSON = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../test/resources/packageExample.json'), 'utf8'));
		const fakedExtension = {
			id: 'test',
			extensionUri: null,
			extensionPath: '',
			isActive: true,
			packageJSON,
			exports: '',
			activate: null,
			extensionKind: vscode.ExtensionKind.Workspace
		};

		const extensions = [fakedExtension];
		const result = plugin.collectBuildFilePattern(extensions);
		assert(result.length === 2);
		assert(result[0].endsWith("^pom.xml$"));
		assert(result[1].endsWith(".*\\.gradle(\\.kts)?$"));
	});

	test('should collect java extensions', () => {
		const packageJSON = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../test/resources/packageExample.json'), 'utf8'));
		const fakedExtension = {
			id: 'test',
			extensionUri: null,
			extensionPath: '',
			isActive: true,
			packageJSON,
			exports: '',
			activate: null,
			extensionKind: vscode.ExtensionKind.Workspace
		};

		const extensions = [fakedExtension];
		const result = plugin.collectJavaExtensions(extensions);
		assert(result.length === 1);
		assert(result[0].endsWith(path.normalize('./bin/java.extend.jar')));
	});

	test('should skip contributed java extensions the server already ships', () => {
		const serverPluginsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'server-plugins-'));
		try {
			fs.writeFileSync(path.join(serverPluginsDir, 'org.objectweb.asm_9.10.1.jar'), '');
			const fakedExtension = {
				id: 'test',
				extensionUri: null,
				extensionPath: '',
				isActive: true,
				packageJSON: {
					contributes: {
						javaExtensions: ['./server/org.objectweb.asm_9.10.1.jar', './server/org.objectweb.asm.tree_9.10.1.jar']
					}
				},
				exports: '',
				activate: null,
				extensionKind: vscode.ExtensionKind.Workspace
			};

			const result = plugin.collectJavaExtensions([fakedExtension], serverPluginsDir);
			assert.deepStrictEqual(result.map(bundle => path.basename(bundle)), ['org.objectweb.asm.tree_9.10.1.jar']);
		} finally {
			fs.rmSync(serverPluginsDir, { recursive: true, force: true });
		}
	});

	test('should keep one copy of a java extension that several extensions contribute', () => {
		const serverPluginsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'server-plugins-'));
		try {
			const fakeExtension = (id: string, javaExtensions: string[]) => ({
				id,
				extensionUri: null,
				extensionPath: path.join(serverPluginsDir, id),
				isActive: true,
				packageJSON: {
					contributes: { javaExtensions }
				},
				exports: '',
				activate: null,
				extensionKind: vscode.ExtensionKind.Workspace
			});
			const first = fakeExtension('first', ['./server/com.example.shared_1.0.0.jar']);
			const second = fakeExtension('second', ['./server/com.example.shared_1.0.0.jar', './server/com.example.own_1.0.0.jar']);

			const result = plugin.collectJavaExtensions([first, second], serverPluginsDir);
			assert.deepStrictEqual(result, [
				path.join(serverPluginsDir, 'first', 'server', 'com.example.shared_1.0.0.jar'),
				path.join(serverPluginsDir, 'second', 'server', 'com.example.own_1.0.0.jar')
			]);
		} finally {
			fs.rmSync(serverPluginsDir, { recursive: true, force: true });
		}
	});

	test('should parse Java version', () => {
		// Test boundaries
		assert.equal(requirements.parseMajorVersion(null), 0);
		assert.equal(requirements.parseMajorVersion(undefined), 0);
		assert.equal(requirements.parseMajorVersion(''), 0);
		assert.equal(requirements.parseMajorVersion('foo'), 0);
		assert.equal(requirements.parseMajorVersion('version'), 0);
		assert.equal(requirements.parseMajorVersion('version ""'), 0);
		assert.equal(requirements.parseMajorVersion('version "NaN"'), 0);

		// Test the real stuff
		assert.equal(requirements.parseMajorVersion('1.7'), 7);
		assert.equal(requirements.parseMajorVersion('1.8.0_151'), 8);
		assert.equal(requirements.parseMajorVersion('9'), 9);
		assert.equal(requirements.parseMajorVersion('9.0.1'), 9);
		assert.equal(requirements.parseMajorVersion('10-ea'), 10);
	});

	test('should detect debug flag', () => {
		assert(!java.hasDebugFlag(['debug', '-debug']));
		assert(java.hasDebugFlag(['foo', '--inspect']));
		assert(java.hasDebugFlag(['foo', '--inspect=127.0.0.1:1234']));
		assert(java.hasDebugFlag(['foo', '--inspect-brk']));
		assert(java.hasDebugFlag(['foo', '--inspect-brk=127.0.0.1:1234']));
		// deprecated flags
		assert(java.hasDebugFlag(['foo', '--debug=1234']));
		assert(java.hasDebugFlag(['foo', '--debug-brk=1234']));
	});

	test('should preserve escaped commas in code action snippets', () => {
		const snippet = '${1|HashMap<Integer\\,Integer>,Map<Integer\\,Integer>|} ${2:x} = new HashMap<Integer, Integer>();';

		assert.equal(escapeSnippetLiterals(snippet), snippet);
	});
});
