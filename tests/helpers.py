"""Shared by the tests."""
# Test browsers have no graphics card, so pretend there is one.
FAKE_GPU = "Object.defineProperty(window,'device',{configurable:true,set(v){Object.defineProperty(v,'softGPU',{value:false});Object.defineProperty(window,'device',{value:v})}});"
