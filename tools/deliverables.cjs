'use strict';

const {createHash}=require('node:crypto');
const fs=require('node:fs/promises');
const {join}=require('node:path');
const {version}=require('../package.json');

const prefix='escapa-del-boyberry-'+version+'-';
const packages={
  'windows-x64':prefix+'windows-x64.exe',
  'macos-x64':prefix+'macos-x64.zip',
  'macos-arm64':prefix+'macos-arm64.zip',
  'linux-x64':prefix+'linux-x64.AppImage'
};
const files=[...Object.values(packages),prefix+'web.zip'];
async function hashFile(path) {
  const hash=createHash('sha256');
  const handle=await fs.open(path);
  for await(const chunk of handle.createReadStream())hash.update(chunk);
  return hash.digest('hex');
}
async function checksums(dir,expected=files) {
  const sums=[];
  for(const name of expected)sums.push(await hashFile(join(dir,name))+'  '+name);
  await fs.writeFile(join(dir,'SHA256SUMS.txt'),sums.join('\n')+'\n');
}
module.exports={prefix,packages,files,checksums};
if(require.main===module)checksums(process.argv[2]||'staging')
  .catch(error=>{console.error(error);process.exitCode=1;});
