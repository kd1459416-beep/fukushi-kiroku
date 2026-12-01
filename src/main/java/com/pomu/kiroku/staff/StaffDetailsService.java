package com.pomu.kiroku.staff;

import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

@Service
public class StaffDetailsService implements UserDetailsService {

    private final StaffRepository staffRepository;

    public StaffDetailsService(StaffRepository staffRepository) {
        this.staffRepository = staffRepository;
    }

    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        Staff staff = staffRepository.findByLoginId(username)
                .orElseThrow(() -> new UsernameNotFoundException("職員が見つかりません: " + username));
        return User.withUsername(staff.getLoginId())
                .password(staff.getPasswordHash())
                .disabled(!staff.isEnabled())
                .roles(staff.getRole().name())
                .build();
    }
}