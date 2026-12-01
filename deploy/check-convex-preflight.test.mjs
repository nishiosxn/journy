import test from 'node:test';
import assert from 'node:assert/strict';
import {validateRequest} from './check-convex-preflight.mjs';
const request={action:"dry-run-only",plan:"free",region:"aws-eu-west-1",noPaymentMethod:true,rcSha:"e5f612da6d548b73c726a85e72659079c98c0d1b",url:"https://fictional-journy-123.convex.cloud"};
test("only exact production deployment matches",()=>{assert.equal(validateRequest(request,"prod:fictional-journy-123|fictional"),true);for(const key of ["","dev:fictional-journy-123|fictional","preview:team:project|fictional","prod:other-project|fictional","prod:fictional-journy-123|"])assert.throws(()=>validateRequest(request,key))});
test("no paid or unknown target allowed",()=>{for(const bad of [{action:"deploy"},{plan:"starter"},{region:"us"},{noPaymentMethod:false},{rcSha:"wrong"},{url:"https://fictional-journy-123.convex.cloud/path"},{url:"http://fictional-journy-123.convex.cloud"},{url:"https://fictional-journy-123.convex.cloud.evil.invalid"}])assert.throws(()=>validateRequest({...request,...bad},"prod:fictional-journy-123|fictional"))});
