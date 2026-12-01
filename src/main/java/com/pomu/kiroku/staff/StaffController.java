package com.pomu.kiroku.staff;

import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/staff")
public class StaffController {

    private static final int MIN_PASSWORD_LENGTH = 8;
    private static final Pattern LOGIN_ID_PATTERN = Pattern.compile("[A-Za-z0-9._-]{3,30}");

    private final StaffRepository staffRepository;
    private final PasswordEncoder passwordEncoder;
    private final CurrentStaff currentStaff;

    public StaffController(StaffRepository staffRepository,
                           PasswordEncoder passwordEncoder,
                           CurrentStaff currentStaff) {
        this.staffRepository = staffRepository;
        this.passwordEncoder = passwordEncoder;
        this.currentStaff = currentStaff;
    }

    @GetMapping
    public List<StaffView> list() {
        return staffRepository.findAllByOrderByLoginIdAsc().stream()
                .map(StaffView::from)
                .toList();
    }

    @PostMapping
    public StaffView create(@RequestBody StaffCreateRequest request) {
        String loginId = request.loginId() == null ? "" : request.loginId().trim();
        if (!LOGIN_ID_PATTERN.matcher(loginId).matches()) {
            throw badRequest("ログインIDは、半角の英数字と . _ - で、3〜30文字にしてください。");
        }
        if (isBlank(request.name())) {
            throw badRequest("名前を入れてください。");
        }
        checkPassword(request.password());
        if (request.role() == null) {
            throw badRequest("役割を選んでください。");
        }
        if (staffRepository.existsByLoginId(loginId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "このログインIDは、もう使われています。");
        }

        Staff staff = new Staff(loginId, request.name().trim(),
                passwordEncoder.encode(request.password()), request.role());
        return StaffView.from(staffRepository.save(staff));
    }

    @PostMapping("/{id}/enabled")
    public StaffView changeEnabled(@PathVariable UUID id, @RequestBody StaffEnabledRequest request) {
        Staff staff = findOrThrow(id);
        if (!request.enabled() && staff.getId().equals(currentStaff.staff().getId())) {
            throw badRequest("自分自身を使えなくすることはできません。");
        }
        staff.setEnabled(request.enabled());
        return StaffView.from(staffRepository.save(staff));
    }

    @PostMapping("/{id}/password")
    public void resetPassword(@PathVariable UUID id, @RequestBody StaffPasswordRequest request) {
        checkPassword(request.password());
        Staff staff = findOrThrow(id);
        staff.changePassword(passwordEncoder.encode(request.password()));
        staffRepository.save(staff);
    }

    private void checkPassword(String password) {
        if (password == null || password.length() < MIN_PASSWORD_LENGTH) {
            throw badRequest("パスワードは" + MIN_PASSWORD_LENGTH + "文字以上にしてください。");
        }
    }

    private Staff findOrThrow(UUID id) {
        return staffRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "職員が見つかりません。"));
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}