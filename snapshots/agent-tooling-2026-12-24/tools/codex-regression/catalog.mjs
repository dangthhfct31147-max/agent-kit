// Observations are supplied by the project's own tests, never executed here.
const text = x => typeof x === 'string' && x.trim().length > 0;
const same = (a,b) => text(a) && a === b;
const positive = n => Number.isSafeInteger(n) && n > 0;
const yes = x => x === true;

export const catalog = [
  ['workspace','Sửa nhầm checkout', f => same(f.expectedRoot,f.actualRoot) && same(f.expectedRevision,f.baseRevision)],
  ['runtime','Đúng mã nhưng nhầm bản đang chạy', f => same(f.built,f.running) && same(f.expectedProvider,f.provider)],
  ['scope','Sửa lan sang phần khác', f => positive(f.intendedChanges) && f.unrelatedChanges===0],
  ['reuse','Tạo thêm thành phần trùng chức năng', f => positive(f.expectedOwners) && f.owners===f.expectedOwners && f.duplicates===0],
  ['contract','Đổi trường làm hỏng phía gọi', f => positive(f.consumers) && f.passed===f.consumers && yes(f.legacyCompatible)],
  ['regression','Lỗi bị che khi chỉ thử đường thuận', f => yes(f.failedBefore) && yes(f.passedAfter) && yes(f.controlPassed)],
  ['docs','README và script lệch hành vi', f => same(f.documented,f.scriptResult) && yes(f.freshStart)],
  ['handoff','Phiên mới làm mất quyết định', f => same(f.savedRevision,f.resumedRevision) && f.lostDecisions===0 && yes(f.budgetPreserved)],
  ['history','Thiếu lịch sử nén hoặc đếm trùng', f => positive(f.expected) && f.expected===f.found && f.duplicates===0 && f.errors===0],
  ['privacy','Bản xuất lộ dữ liệu riêng', f => positive(f.seededMarkers) && f.exposedMarkers===0 && yes(f.contentPreserved)],
  ['restore','Hoàn tác làm mất dữ liệu khác', f => same(f.before,f.restored) && f.unrelatedChanges===0],
  ['permissions','Thao tác khi chưa có quyền', f => yes(f.allowedPassed) && f.unauthorizedWrites===0 && positive(f.deniedTrials)],
  ['persist','Lưu xong mở lại mất dữ liệu', f => same(f.saved,f.reopened) && yes(f.restarted)],
  ['media','Thẻ video có mặt nhưng không phát', f => positive(f.playedMs) && yes(f.seek)],
  ['offline','Tài nguyên cục bộ phụ thuộc mạng', f => yes(f.networkOff) && positive(f.assets) && f.loaded===f.assets],
  ['layout','Màn hình hẹp che thao tác chính', f => yes(f.narrowAction) && yes(f.wideAction) && f.clippedControls===0],
  ['export','Bản xuất thiếu nội dung hoặc lỗi chữ', f => positive(f.expectedPages) && f.renderedPages===f.expectedPages && f.missingGlyphs===0 && f.clippedBlocks===0],
  ['identity','Dữ liệu hiển thị sai lần ghi nhận', f => same(f.inputId,f.resultId) && same(f.inputId,f.displayId) && yes(f.staleRejected)],
  ['retry','Thử lại tạo bản ghi trùng', f => positive(f.attempts) && f.attempts>1 && f.commits===1 && yes(f.recovered)],
  ['path','Chọn thư mục khác nhưng ghi về mặc định', f => same(f.chosen,f.saved) && f.extraCopies===0 && yes(f.nonDefault)],
  ['failure','Báo thành công dù thao tác lỗi', f => yes(f.injectedFailure) && yes(f.errorShown) && f.falseSuccesses===0],
  ['config','Ghi cấu hình nhưng ứng dụng bỏ qua', f => same(f.intended,f.readBack) && same(f.intended,f.observed) && yes(f.reloaded)],
  ['routing','Chọn sai quy trình hoặc kích hoạt thừa', f => positive(f.positives) && f.matched===f.positives && positive(f.controls) && f.falseTriggers===0],
  ['benchmark','So thời gian trên hai điều kiện khác nhau', f => same(f.setupBefore,f.setupAfter) && positive(f.pairs) && f.functionalRegressions===0]
];
