"use strict";
const assert=require("node:assert/strict"),{validId,deviceName}=require("../services/customerSessions");
assert.equal(validId("a".repeat(64)),true);assert.equal(validId({$ne:null}),false);assert.equal(validId("x".repeat(64)),false);assert.equal(deviceName({get:()=>"Mozilla iPhone Safari"}),"Safari · iOS");
assert.equal(deviceName({get:()=>"Mozilla Windows Chrome"}),"Chrome · Windows");console.log("Customer session helper tests passed");