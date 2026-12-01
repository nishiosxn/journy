import test from 'node:test';
import assert from 'node:assert/strict';
import {validateRequest} from './check-convex-preflight.mjs';
const request={action:"dry-run-only",plan:"free",region:"aws-eu-west-1",noPaymentMethod:true,rcSha:"624790f255dfb876023ea2f35863f7abe0ef455f",url:"https://fictional-journy-123.eu-west-1.convex.cloud"};
test("only exact production deployment matches",()=>{assert.equal(validateRequest(request,"prod:fictional-journy-123|fictional"),true);for(const key of ["","dev:fictional-journy-123|fictional","preview:team:project|fictional","prod:other-project|fictional","prod:fictional-journy-123|"])assert.throws(()=>validateRequest(request,key))});
test("no paid or unknown target allowed",()=>{for(const bad of [{url:"https://fictional-journy-123.convex.cloud"},{url:"https://fictional-journy-123.us-east-1.convex.cloud"},{action:"deploy"},{plan:"starter"},{region:"us"},{noPaymentMethod:false},{rcSha:"wrong"},{url:"https://fictional-journy-123.eu-west-1.convex.cloud/path"},{url:"http://fictional-journy-123.eu-west-1.convex.cloud"},{url:"https://fictional-journy-123.eu-west-1.convex.cloud.evil.invalid"}])assert.throws(()=>validateRequest({...request,...bad},"prod:fictional-journy-123|fictional"))});

test("harmless clipboard formatting accepted but unscoped or admin credentials refused",()=>{const key="prod:fictional-journy-123|fictional";for(const value of ["  "+key+"\n",'CONVEX_DEPLOY_KEY="'+key+'"',"export CONVEX_DEPLOY_KEY='"+key+"'"])assert.equal(validateRequest(request,value),true);for(const value of ["fictional-journy-123|fictional","prod:fictional-journy-123","prod:fictional-journy-123|x y","prod:fictional-journy-123|x|y"])assert.throws(()=>validateRequest(request,value))});

import {classifyFailure} from './check-convex-preflight.mjs';
test("CLI diagnostics never expose raw content or credentials",()=>{const sensitive="prod:fictional|secret-value";assert.equal(classifyFailure({stderr:"403 permission denied "+sensitive}),"PERMISSION_DENIED");assert.equal(classifyFailure({stderr:"error TS2307 "+sensitive}),"TYPECHECK_FAILURE TS2307");assert.equal(classifyFailure({stderr:sensitive}),"UNCLASSIFIED")});
