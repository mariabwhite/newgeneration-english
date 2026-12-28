begin;
drop function nge_device.active(uuid,uuid);
drop table nge_device.state;
drop schema nge_device;
drop role nge_device_api;
commit;
