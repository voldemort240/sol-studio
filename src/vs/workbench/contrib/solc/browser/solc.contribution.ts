import './soliditySidebar.js';
import './compiler/compilerView.js';

import './vm/hardhatPanel.js';
import './vmStartup.js';

import './vm/vmView.js';

import { Registry } from '../../../../platform/registry/common/platform.js';
import { Extensions, IOutputChannelRegistry } from '../../../services/output/common/output.js';

Registry.as<IOutputChannelRegistry>(Extensions.OutputChannels).registerChannel({
	id: 'solidityCompiler',
	label: 'Compiler',
	log: false
});
