# Rollback — staging
1. Disable NGE_DEVICE_ENABLED and block this route at the staging gateway. Confirm no data or calendar request succeeds.
2. Revoke staging test sessions through Supabase Auth. Clear site cookies on test devices. Remove the exact device redirect allowlist entry only if added for this test.
3. Restore preceding Pages build and invalidate changed JS/HTML. Verify both family roles. For a clean checkout containing only this patch use git apply --check nge-device-rollback.patch then git apply nge-device-rollback.patch. Stop on conflicts.
4. Stop cleanup job, detach Hyperdrive, revoke the dedicated login membership, remove staging-only secrets. Confirm no other consumer depends on the binding state. Execute down.sql as migration owner only when disposable staging bindings may be destroyed. No CASCADE, no edits to auth, profiles or lesson rows. Verify nge_device schema and nge_device_api role are absent.
